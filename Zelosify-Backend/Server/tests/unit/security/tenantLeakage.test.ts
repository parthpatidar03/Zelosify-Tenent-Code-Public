import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Tenant-leakage tests (checklist section 10: "Tenant A can't see tenant B's data").
 *
 * These call the real Impl functions with a mocked Prisma client, simulating what
 * the database actually does when a query is correctly tenant-scoped: a row that
 * belongs to a different tenant simply doesn't match the `where` filter, so Prisma
 * returns null/empty — exactly as it would against a real cross-tenant Postgres row.
 * Every assertion here is "the caller gets 404, never a hint the resource exists."
 */

const findFirstOpening = vi.fn();
const findFirstProfile = vi.fn();
const findUniqueProfile = vi.fn();

vi.mock("@/config/prisma/prisma.js", () => ({
  default: {
    opening: { findFirst: findFirstOpening },
    hiringProfile: {
      findFirst: findFirstProfile,
      findUnique: findUniqueProfile,
    },
    $transaction: vi.fn(async (fn: any) => fn({})),
  },
}));

function mockRes() {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
}

function mockReq(overrides: any = {}) {
  return {
    params: {},
    user: {
      id: "user-A",
      role: "IT_VENDOR",
      tenant: { tenantId: "tenant-A" },
    },
    ...overrides,
  } as any;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("Tenant leakage — vendor: resolveTenantOpening", () => {
  it("tenant A cannot resolve an opening belonging to tenant B (query returns null)", async () => {
    const { resolveTenantOpening } = await import(
      "@/controllers/vendor/openings/resolveTenantOpening.js"
    );

    // Simulate what Postgres actually returns: since the where-clause includes
    // tenantId, a cross-tenant row never matches.
    findFirstOpening.mockResolvedValue(null);

    const req = mockReq();
    const result = await resolveTenantOpening(req, "opening-belongs-to-tenant-B");

    expect(result).toBeNull();
    expect(findFirstOpening).toHaveBeenCalledWith({
      where: { id: "opening-belongs-to-tenant-B", tenantId: "tenant-A" },
    });
  });
});

describe("Tenant leakage — vendor: deleteProfileImpl", () => {
  it("returns 404 (not 403) when the profile's opening belongs to another tenant", async () => {
    const { deleteProfileImpl } = await import(
      "@/controllers/vendor/openings/deleteProfileImpl.js"
    );

    // Profile technically exists in the DB, but its opening is tenant B's —
    // the impl must still refuse with 404, never confirming existence.
    findFirstProfile.mockResolvedValue({
      id: 1,
      uploadedBy: "user-A",
      opening: { tenantId: "tenant-B" },
    });

    const req = mockReq({ params: { id: "opening-1", profileId: "1" } });
    const res = mockRes();

    await deleteProfileImpl(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.status).not.toHaveBeenCalledWith(403);
  });
});

describe("Tenant leakage — hiring manager: loadOwnedProfile", () => {
  it("returns 404 (not 403) when the profile's opening belongs to another tenant", async () => {
    const { loadOwnedProfile } = await import(
      "@/controllers/hiring/openings/loadOwnedProfile.js"
    );

    findUniqueProfile.mockResolvedValue({
      id: 1,
      isDeleted: false,
      opening: { tenantId: "tenant-B", hiringManagerId: "manager-A" },
    });

    const req = mockReq({
      user: { id: "manager-A", role: "HIRING_MANAGER", tenant: { tenantId: "tenant-A" } },
    });

    const result = await loadOwnedProfile(req, "1");

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.statusCode).toBe(404);
    }
  });
});
