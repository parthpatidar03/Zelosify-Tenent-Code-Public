import { prisma } from "../../src/config/prisma.js";

export async function resetDb() {
  await prisma.candidate.deleteMany();
  await prisma.opening.deleteMany();
  await prisma.user.deleteMany();
  await prisma.tenant.deleteMany();
}
