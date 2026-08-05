import { describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";
import { authenticate, requireRole } from "../../src/middleware/auth.js";
import { signToken } from "../../src/modules/auth/jwt.js";

function mockRes() {
  return {} as Response;
}

describe("authenticate", () => {
  it("rejects a request with no Authorization header", () => {
    const req = { headers: {} } as Request;
    const next = vi.fn();
    authenticate(req, mockRes(), next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 401 }));
  });

  it("rejects a malformed bearer token", () => {
    const req = { headers: { authorization: "Bearer not-a-real-token" } } as Request;
    const next = vi.fn();
    authenticate(req, mockRes(), next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 401 }));
  });

  it("attaches the decoded payload to req.user on a valid token", () => {
    const token = signToken({ sub: "u1", tenantId: "t1", role: "VENDOR", email: "v@x.com" });
    const req = { headers: { authorization: `Bearer ${token}` } } as Request;
    const next = vi.fn();
    authenticate(req, mockRes(), next);
    expect(next).toHaveBeenCalledWith();
    expect(req.user).toMatchObject({ sub: "u1", tenantId: "t1", role: "VENDOR" });
  });
});

describe("requireRole", () => {
  it("blocks a role that is not in the allowed list", () => {
    const req = { user: { sub: "u1", tenantId: "t1", role: "VENDOR", email: "v@x.com" } } as Request;
    const next = vi.fn();
    requireRole("HIRING_MANAGER")(req, mockRes(), next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 403 }));
  });

  it("allows a role that is in the allowed list", () => {
    const req = { user: { sub: "u1", tenantId: "t1", role: "HIRING_MANAGER", email: "m@x.com" } } as Request;
    const next = vi.fn();
    requireRole("HIRING_MANAGER", "VENDOR")(req, mockRes(), next);
    expect(next).toHaveBeenCalledWith();
  });
});
