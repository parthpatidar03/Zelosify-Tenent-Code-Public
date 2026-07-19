/**
 * One-off manual verification script for WP-C1/C5/C6/C7 — NOT part of the app,
 * NOT the automated test suite (that's tests/unit + future tests/integration).
 * Uploads a real fixture to S3, creates a matching Opening + HiringProfile, runs
 * the real orchestrator against the live Groq API, and prints what got persisted.
 *
 * Usage: npx tsx scripts/e2eAgentTest.ts <path-to-fixture.pptx>
 */
import dotenv from "dotenv";
dotenv.config();

import fs from "fs";
import path from "path";
import prisma from "../src/config/prisma/prisma.js";
import { createStorageService } from "../src/services/storage/storageFactory.js";
import { orchestrator } from "../src/services/recommendation/orchestrator.js";

async function main() {
  const fixturePath = process.argv[2];
  if (!fixturePath) throw new Error("Usage: e2eAgentTest.ts <fixture.pptx>");

  const tenant = await prisma.tenants.findFirst({ where: { companyName: "Bruce Wayne Corp" } });
  if (!tenant) throw new Error("Seed tenant not found — run `npx prisma db seed` first");

  const opening = await prisma.opening.findFirst({
    where: { tenantId: tenant.tenantId, title: "Frontend Developer" },
  });
  if (!opening) throw new Error("Seeded 'Frontend Developer' opening not found");

  const vendor = await prisma.user.findFirst({
    where: { tenantId: tenant.tenantId, role: "IT_VENDOR" },
  });
  if (!vendor) throw new Error("Seeded IT_VENDOR user not found");

  console.log("Opening:", opening.title, "| required:", opening.requiredSkills, "| exp:", opening.experienceMin, "-", opening.experienceMax, "| location:", opening.location);

  const s3Key = `${tenant.tenantId}/${opening.id}/${Date.now()}_${path.basename(fixturePath)}`;
  const storage = createStorageService();
  const buffer = fs.readFileSync(fixturePath);
  await storage.putObject(s3Key, buffer, "application/vnd.openxmlformats-officedocument.presentationml.presentation");
  console.log("Uploaded to S3 key:", s3Key);

  const profile = await prisma.hiringProfile.create({
    data: {
      openingId: opening.id,
      s3Key,
      uploadedBy: vendor.id,
      status: "SUBMITTED",
    },
  });
  console.log("Created HiringProfile id:", profile.id);

  console.log("\n--- Running orchestrator (live Groq call) ---\n");
  const start = Date.now();
  await orchestrator.runRecommendation(profile.id);
  console.log(`\n--- Orchestrator finished in ${Date.now() - start}ms ---\n`);

  const result = await prisma.hiringProfile.findUnique({ where: { id: profile.id } });
  console.log("PERSISTED RESULT:");
  console.log(JSON.stringify(result, null, 2));

  await prisma.$disconnect();
}

main().catch((e) => {
  console.error("E2E TEST FAILED:", e);
  process.exit(1);
});
