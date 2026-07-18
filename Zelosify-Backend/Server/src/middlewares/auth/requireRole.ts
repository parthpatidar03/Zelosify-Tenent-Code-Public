import type { Response, NextFunction } from "express";
import { Role } from "@prisma/client";
import type { AuthenticatedRequest } from "../../types/typeIndex.js";

/**
 * Database-role-based authorization middleware.
 *
 * Runs AFTER `authenticateUser`, which loads the user (including their role from the
 * `User` table) and attaches it to `req.user`. Authorization here is based purely on
 * that database role — the single source of truth for RBAC in the new Contract Module.
 * See Documentation/03-rbac-source-of-truth.md for why we don't re-check Keycloak token
 * claims separately (as the legacy `authorizeRole()` does).
 *
 * Unlike the legacy `authorizeRole(role: string)`, this accepts MULTIPLE allowed roles
 * in a single call, e.g. `requireRole(Role.IT_VENDOR, Role.HIRING_MANAGER)`.
 *
 * @param allowedRoles - one or more roles permitted to access the route
 */
export function requireRole(...allowedRoles: Role[]) {
  return (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): void => {
    const role = req.user?.role;

    if (!role) {
      // No authenticated user on the request — authenticateUser must run first.
      res
        .status(401)
        .json({ status: "error", message: "Authentication required" });
      return;
    }

    if (!allowedRoles.includes(role as Role)) {
      res.status(403).json({ status: "error", message: "Forbidden" });
      return;
    }

    next();
  };
}
