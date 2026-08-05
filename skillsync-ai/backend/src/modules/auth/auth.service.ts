import bcrypt from "bcryptjs";
import { prisma } from "../../config/prisma.js";
import { signToken } from "./jwt.js";
import { conflict, unauthorized } from "../../utils/AppError.js";
import type { LoginInput, RegisterInput } from "./auth.schema.js";

const SALT_ROUNDS = 12;

export async function register(input: RegisterInput) {
  const existingUser = await prisma.user.findUnique({ where: { email: input.email } });
  if (existingUser) throw conflict("An account with this email already exists");

  let tenant = await prisma.tenant.findUnique({ where: { slug: input.tenantSlug } });

  if (!tenant) {
    if (input.role !== "HIRING_MANAGER") {
      throw conflict("Unknown organization. Ask a hiring manager to create it first, or register as a hiring manager.");
    }
    tenant = await prisma.tenant.create({
      data: { slug: input.tenantSlug, name: input.tenantName ?? input.tenantSlug },
    });
  }

  const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);
  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      passwordHash,
      role: input.role,
      tenantId: tenant.id,
    },
  });

  const token = signToken({ sub: user.id, tenantId: tenant.id, role: user.role, email: user.email });
  return { token, user: toPublicUser(user), tenant };
}

export async function login(input: LoginInput) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user) throw unauthorized("Invalid email or password");

  const valid = await bcrypt.compare(input.password, user.passwordHash);
  if (!valid) throw unauthorized("Invalid email or password");

  const token = signToken({ sub: user.id, tenantId: user.tenantId, role: user.role, email: user.email });
  return { token, user: toPublicUser(user) };
}

function toPublicUser(user: { id: string; name: string; email: string; role: string; tenantId: string }) {
  return { id: user.id, name: user.name, email: user.email, role: user.role, tenantId: user.tenantId };
}
