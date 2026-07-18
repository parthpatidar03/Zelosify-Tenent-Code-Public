import { describe, it, expect, vi } from "vitest";
import { requireRole } from "@/middlewares/auth/requireRole.js";
import { tenantScope } from "@/utils/RBAC/tenantScope.js";
import { Role } from "@prisma/client";

function mockRes() {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
}

describe("requireRole (DB-role RBAC)", () => {
  it("calls next() when the user's role is allowed", () => {
    const req: any = { user: { role: Role.IT_VENDOR } };
    const res = mockRes();
    const next = vi.fn();

    requireRole(Role.IT_VENDOR)(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });

  it("returns 403 when the user's role is NOT allowed (wrong-role access)", () => {
    const req: any = { user: { role: Role.IT_VENDOR } };
    const res = mockRes();
    const next = vi.fn();

    requireRole(Role.HIRING_MANAGER)(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it("supports multiple allowed roles in one call", () => {
    const req: any = { user: { role: Role.HIRING_MANAGER } };
    const res = mockRes();
    const next = vi.fn();

    requireRole(Role.IT_VENDOR, Role.HIRING_MANAGER)(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
  });

  it("returns 401 when there is no authenticated user", () => {
    const req: any = {};
    const res = mockRes();
    const next = vi.fn();

    requireRole(Role.IT_VENDOR)(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });
});

describe("tenantScope", () => {
  it("returns the tenantId filter for a valid authenticated request", () => {
    const req: any = { user: { tenant: { tenantId: "tenant-abc" } } };
    expect(tenantScope(req)).toEqual({ tenantId: "tenant-abc" });
  });

  it("throws (fails closed) when no tenant is present", () => {
    const req: any = { user: {} };
    expect(() => tenantScope(req)).toThrow(/missing tenant/);
  });
});
