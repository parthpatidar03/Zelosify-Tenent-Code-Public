import { PrismaClient, Role, OpeningStatus } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Starting seed...');

  // Create Tenant
  const tenant = await prisma.tenants.create({
    data: {
      companyName: 'Bruce Wayne Corp',
    },
  });

  console.log(`Created tenant: ${tenant.companyName} (${tenant.tenantId})`);

  // Create Hiring Manager
  const manager = await prisma.user.create({
    data: {
      email: 'hiring.manager@brucewaynecorp.com',
      username: 'bruce_wayne_manager',
      firstName: 'Bruce',
      lastName: 'Wayne',
      role: Role.HIRING_MANAGER,
      tenantId: tenant.tenantId,
      profileComplete: true,
    },
  });

  console.log(`Created hiring manager: ${manager.email} (${manager.id})`);

  // Create IT Vendor (same tenant) — the second required persona.
  // NOTE: this creates the DB row only. To actually LOG IN as this user, it must
  // also be registered via the setup guide's POST /api/v1/auth/register flow using
  // this tenant's tenantId (which sets the Keycloak externalId). See WP-A2 in the plan.
  const vendor = await prisma.user.create({
    data: {
      email: 'vendor@brucewaynecorp.com',
      username: 'wayne_it_vendor',
      firstName: 'Lucius',
      lastName: 'Fox',
      role: Role.IT_VENDOR,
      tenantId: tenant.tenantId,
      profileComplete: true,
    },
  });

  console.log(`Created IT vendor: ${vendor.email} (${vendor.id})`);

  // Create 12 distinct Openings.
  // requiredSkills are lowercase/normalized so they compare cleanly against the
  // agent's normalizedSkills[] output in the deterministic skill-match step (WP-C3).
  const openingsData = [
    {
      title: 'Senior Software Engineer',
      description: 'Looking for a senior engineer with Node.js and React experience.',
      location: 'Gotham City',
      contractType: 'FULL_TIME',
      experienceMin: 5,
      experienceMax: 10,
      requiredSkills: ['node.js', 'react', 'typescript', 'postgresql', 'aws'],
    },
    {
      title: 'Data Scientist',
      description: 'Analyze crime patterns using machine learning.',
      location: 'Gotham City',
      contractType: 'FULL_TIME',
      experienceMin: 3,
      experienceMax: 7,
      requiredSkills: ['python', 'machine learning', 'pandas', 'sql', 'tensorflow'],
    },
    {
      title: 'Security Specialist',
      description: 'Manage physical and logical security for Wayne Enterprises.',
      location: 'Gotham City',
      contractType: 'FULL_TIME',
      experienceMin: 4,
      experienceMax: 8,
      requiredSkills: ['network security', 'penetration testing', 'siem', 'firewalls', 'incident response'],
    },
    {
      title: 'Frontend Developer',
      description: 'Build modern user interfaces with Next.js.',
      location: 'Remote',
      contractType: 'CONTRACT',
      experienceMin: 2,
      experienceMax: 5,
      requiredSkills: ['react', 'next.js', 'typescript', 'css', 'html'],
    },
    {
      title: 'DevOps Engineer',
      description: 'Maintain cloud infrastructure and CI/CD pipelines.',
      location: 'Gotham City',
      contractType: 'FULL_TIME',
      experienceMin: 4,
      experienceMax: 9,
      requiredSkills: ['docker', 'kubernetes', 'ci/cd', 'aws', 'terraform'],
    },
    {
      title: 'Product Manager',
      description: 'Lead product strategy and execution.',
      location: 'New York',
      contractType: 'FULL_TIME',
      experienceMin: 5,
      experienceMax: 12,
      requiredSkills: ['product strategy', 'roadmapping', 'agile', 'stakeholder management', 'analytics'],
    },
    {
      title: 'QA Engineer',
      description: 'Ensure software quality through automated testing.',
      location: 'Remote',
      contractType: 'CONTRACT',
      experienceMin: 2,
      experienceMax: 6,
      requiredSkills: ['selenium', 'cypress', 'test automation', 'javascript', 'jira'],
    },
    {
      title: 'UX Researcher',
      description: 'Conduct user research and usability testing.',
      location: 'Gotham City',
      contractType: 'FULL_TIME',
      experienceMin: 3,
      experienceMax: 7,
      requiredSkills: ['user research', 'usability testing', 'figma', 'interviewing', 'survey design'],
    },
    {
      title: 'Systems Administrator',
      description: 'Manage internal IT systems and networks.',
      location: 'Gotham City',
      contractType: 'FULL_TIME',
      experienceMin: 3,
      experienceMax: 8,
      requiredSkills: ['linux', 'windows server', 'networking', 'active directory', 'bash'],
    },
    {
      title: 'Marketing Specialist',
      description: 'Develop and execute marketing campaigns.',
      location: 'Metropolis',
      contractType: 'FULL_TIME',
      experienceMin: 2,
      experienceMax: 5,
      requiredSkills: ['seo', 'content marketing', 'google analytics', 'social media', 'email marketing'],
    },
    {
      title: 'Legal Counsel',
      description: 'Provide legal advice and draft contracts.',
      location: 'Gotham City',
      contractType: 'FULL_TIME',
      experienceMin: 7,
      experienceMax: 15,
      requiredSkills: ['contract law', 'compliance', 'negotiation', 'corporate law', 'legal drafting'],
    },
    {
      title: 'Financial Analyst',
      description: 'Analyze financial data and build models.',
      location: 'New York',
      contractType: 'FULL_TIME',
      experienceMin: 2,
      experienceMax: 6,
      requiredSkills: ['financial modeling', 'excel', 'valuation', 'forecasting', 'sql'],
    },
  ];

  for (const data of openingsData) {
    await prisma.opening.create({
      data: {
        ...data,
        tenantId: tenant.tenantId,
        hiringManagerId: manager.id,
        status: OpeningStatus.OPEN,
      },
    });
  }

  console.log('Created 12 openings.');
  console.log('Seed completed successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
