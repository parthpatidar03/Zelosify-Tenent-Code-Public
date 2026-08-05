import { afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/config/prisma.js";
import { resetDb } from "../setup/resetDb.js";

const app = createApp();

async function registerHiringManager(tenantSlug: string) {
  const res = await request(app).post("/api/auth/register").send({
    name: "Priya Sharma",
    email: `manager-${tenantSlug}@test.com`,
    password: "password123",
    role: "HIRING_MANAGER",
    tenantSlug,
    tenantName: "Test Co",
  });
  return res.body as { token: string; user: { id: string; tenantId: string } };
}

async function registerVendor(tenantSlug: string) {
  const res = await request(app).post("/api/auth/register").send({
    name: "Jordan Lee",
    email: `vendor-${tenantSlug}@test.com`,
    password: "password123",
    role: "VENDOR",
    tenantSlug,
  });
  return res.body as { token: string; user: { id: string; tenantId: string } };
}

async function createOpening(token: string) {
  const res = await request(app)
    .post("/api/openings")
    .set("Authorization", `Bearer ${token}`)
    .send({
      title: "Senior React Engineer",
      description: "Own the candidate dashboard end to end.",
      location: "Austin, TX",
      contractType: "C2C",
      experienceMin: 3,
      experienceMax: 6,
      requiredSkills: ["React", "TypeScript"],
    });
  return res.body as { id: string };
}

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await resetDb();
  await prisma.$disconnect();
});

describe("auth", () => {
  it("registering a hiring manager creates a new tenant", async () => {
    const { token, user } = await registerHiringManager("acme-1");
    expect(token).toBeTruthy();
    expect(user.tenantId).toBeTruthy();
  });

  it("registering a vendor against an unknown tenant slug is rejected", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "Nobody",
      email: "nobody@test.com",
      password: "password123",
      role: "VENDOR",
      tenantSlug: "does-not-exist",
    });
    expect(res.status).toBe(409);
  });

  it("logs in with correct credentials and rejects wrong ones", async () => {
    await registerHiringManager("acme-2");
    const good = await request(app)
      .post("/api/auth/login")
      .send({ email: "manager-acme-2@test.com", password: "password123" });
    expect(good.status).toBe(200);

    const bad = await request(app)
      .post("/api/auth/login")
      .send({ email: "manager-acme-2@test.com", password: "wrong-password" });
    expect(bad.status).toBe(401);
  });
});

describe("RBAC", () => {
  it("blocks a vendor from creating an opening (403)", async () => {
    await registerHiringManager("acme-3");
    const { token } = await registerVendor("acme-3");
    const res = await request(app)
      .post("/api/openings")
      .set("Authorization", `Bearer ${token}`)
      .send({
        title: "x",
        description: "x".repeat(20),
        location: "Remote",
        contractType: "W2",
        experienceMin: 1,
        requiredSkills: ["React"],
      });
    expect(res.status).toBe(403);
  });

  it("blocks a hiring manager from submitting a candidate (403)", async () => {
    const manager = await registerHiringManager("acme-4");
    const opening = await createOpening(manager.token);
    const res = await request(app)
      .post(`/api/openings/${opening.id}/candidates`)
      .set("Authorization", `Bearer ${manager.token}`)
      .send({ name: "Candidate", resumeText: "x".repeat(30) });
    expect(res.status).toBe(403);
  });

  it("rejects requests with no token (401)", async () => {
    const res = await request(app).get("/api/openings");
    expect(res.status).toBe(401);
  });
});

describe("tenant isolation", () => {
  it("returns 404 (never 403) for an opening in another tenant", async () => {
    const managerA = await registerHiringManager("acme-5");
    const openingA = await createOpening(managerA.token);

    const managerB = await registerHiringManager("acme-6");
    const res = await request(app)
      .get(`/api/openings/${openingA.id}`)
      .set("Authorization", `Bearer ${managerB.token}`);

    expect(res.status).toBe(404);
  });

  it("scopes the openings list to the caller's tenant only", async () => {
    const managerA = await registerHiringManager("acme-7");
    await createOpening(managerA.token);

    const managerB = await registerHiringManager("acme-8");
    await createOpening(managerB.token);

    const res = await request(app).get("/api/openings").set("Authorization", `Bearer ${managerA.token}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
  });
});

describe("candidate pipeline", () => {
  it(
    "runs end to end: submit -> async scoring -> hiring manager sees the recommendation, vendor never sees scores",
    async () => {
      const manager = await registerHiringManager("acme-9");
      const vendor = await registerVendor("acme-9");
      const opening = await createOpening(manager.token);

      const submitRes = await request(app)
        .post(`/api/openings/${opening.id}/candidates`)
        .set("Authorization", `Bearer ${vendor.token}`)
        .send({
          name: "Alex Candidate",
          resumeText:
            "Senior engineer with 4 years of experience. Skilled in React, TypeScript. Based in Austin, TX.",
        });
      expect(submitRes.status).toBe(202);
      expect(submitRes.body.pipelineStage).toBe("QUEUED");
      const candidateId = submitRes.body.id as string;

      // Pipeline runs fire-and-forget (~2.2s of simulated stage delays).
      await new Promise((resolve) => setTimeout(resolve, 3000));

      const managerView = await request(app)
        .get(`/api/openings/${opening.id}/candidates`)
        .set("Authorization", `Bearer ${manager.token}`);
      const scored = managerView.body.find((c: { id: string }) => c.id === candidateId);
      expect(scored.pipelineStage).toBe("DONE");
      expect(scored.recommendation).toBe("Recommended");
      expect(scored.finalScore).toBeGreaterThan(0);
      expect(Array.isArray(scored.trace)).toBe(true);

      const vendorView = await request(app)
        .get(`/api/openings/${opening.id}/candidates`)
        .set("Authorization", `Bearer ${vendor.token}`);
      const own = vendorView.body.find((c: { id: string }) => c.id === candidateId);
      expect(own).toBeTruthy();
      expect(own.finalScore).toBeUndefined();
      expect(own.recommendation).toBeUndefined();
      expect(own.resumeText).toBeUndefined();
    },
    10000,
  );

  it("lets a hiring manager shortlist a candidate", async () => {
    const manager = await registerHiringManager("acme-10");
    const vendor = await registerVendor("acme-10");
    const opening = await createOpening(manager.token);

    const submitRes = await request(app)
      .post(`/api/openings/${opening.id}/candidates`)
      .set("Authorization", `Bearer ${vendor.token}`)
      .send({ name: "Sam Candidate", resumeText: "3 years of experience with React and TypeScript." });

    const statusRes = await request(app)
      .patch(`/api/candidates/${submitRes.body.id}/status`)
      .set("Authorization", `Bearer ${manager.token}`)
      .send({ status: "SHORTLISTED" });

    expect(statusRes.status).toBe(200);
    expect(statusRes.body.status).toBe("SHORTLISTED");
  });
});
