import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const tenant = await prisma.tenant.upsert({
    where: { slug: "acme-staffing" },
    update: {},
    create: { slug: "acme-staffing", name: "Acme Staffing Co." },
  });

  const passwordHash = await bcrypt.hash("password123", 12);

  const hiringManager = await prisma.user.upsert({
    where: { email: "manager@acme.demo" },
    update: {},
    create: {
      email: "manager@acme.demo",
      name: "Priya Sharma",
      passwordHash,
      role: "HIRING_MANAGER",
      tenantId: tenant.id,
    },
  });

  const vendor = await prisma.user.upsert({
    where: { email: "vendor@acme.demo" },
    update: {},
    create: {
      email: "vendor@acme.demo",
      name: "Jordan Lee",
      passwordHash,
      role: "VENDOR",
      tenantId: tenant.id,
    },
  });

  const existing = await prisma.opening.findFirst({ where: { tenantId: tenant.id } });
  if (!existing) {
    await prisma.opening.createMany({
      data: [
        {
          title: "Senior React Engineer",
          description: "Own the candidate-facing dashboard; ship features end to end.",
          location: "Remote",
          contractType: "C2C",
          experienceMin: 4,
          experienceMax: 8,
          requiredSkills: ["React", "TypeScript", "Node.js", "REST APIs"],
          tenantId: tenant.id,
          ownerId: hiringManager.id,
        },
        {
          title: "DevOps / Platform Engineer",
          description: "Own containerized deployments and CI/CD pipelines.",
          location: "Austin, TX",
          contractType: "W2",
          experienceMin: 3,
          experienceMax: null,
          requiredSkills: ["Docker", "Kubernetes", "AWS", "CI/CD", "Terraform"],
          tenantId: tenant.id,
          ownerId: hiringManager.id,
        },
        {
          title: "Backend Engineer (Python)",
          description: "Build and scale internal services.",
          location: "New York, NY",
          contractType: "1099",
          experienceMin: 2,
          experienceMax: 5,
          requiredSkills: ["Python", "SQL", "AWS", "Redis"],
          tenantId: tenant.id,
          ownerId: hiringManager.id,
        },
      ],
    });
  }

  console.log("Seed complete.");
  console.log(`  Hiring manager login: manager@acme.demo / password123`);
  console.log(`  Vendor login:         vendor@acme.demo / password123`);
  console.log(`  (vendor id: ${vendor.id})`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
