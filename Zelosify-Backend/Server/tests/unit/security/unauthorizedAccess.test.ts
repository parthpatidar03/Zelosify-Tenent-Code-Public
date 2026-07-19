import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Unauthorized-access tests (checklist section 10: "wrong role/owner hitting an
 * endpoint"). Role-based RBAC (requireRole -> 403) is already covered exhaustively
 * in tests/unit/rbac/requireRole.test.ts. This file covers the OWNERSHIP checks
 * that sit on top of role + tenant checks — same tenant, same role, but the wrong
 * specific user (a different hiring manager, or a different vendor).
 */

const findUniqueProfile = vi.fn();
const findFirstProfile = vi.fn();

vi.mock("@/config/prisma/prisma.js", () => ({
  default: {
    hiringProfile: {
      findUnique: findUniqueProfile,
      findFirst: findFirstProfile,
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

beforeEach(() => {
  vi.clearAllMocks();
});

describe("Unauthorized access — hiring manager ownership (loadOwnedProfile)", () => {
  it("manager B gets 403 trying to act on manager A's opening profile (same tenant)", async () => {
    const { loadOwnedProfile } = await import(
      "@/controllers/hiring/openings/loadOwnedProfile.js"
    );

    findUniqueProfile.mockResolvedValue({
      id: 1,
      isDeleted: false,
      opening: { tenantId: "tenant-A", hiringManagerId: "manager-A" },
    });

    const req = {
      user: {
        id: "manager-B",
        role: "HIRING_MANAGER",
        tenant: { tenantId: "tenant-A" },
      },
    } as any;

    const result = await loadOwnedProfile(req, "1");

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.statusCode).toBe(403);
      expect(result.message).toMatch(/do not own/i);
    }
  });

  it("the owning manager (manager A) is allowed through", async () => {
    const { loadOwnedProfile } = await import(
      "@/controllers/hiring/openings/loadOwnedProfile.js"
    );

    const profileRow = {
      id: 1,
      isDeleted: false,
      opening: { tenantId: "tenant-A", hiringManagerId: "manager-A" },
    };
    findUniqueProfile.mockResolvedValue(profileRow);

    const req = {
      user: {
        id: "manager-A",
        role: "HIRING_MANAGER",
        tenant: { tenantId: "tenant-A" },
      },
    } as any;

    const result = await loadOwnedProfile(req, "1");

    expect(result.ok).toBe(true);
  });
});

describe("Unauthorized access — vendor ownership (deleteProfileImpl)", () => {
  it("vendor B cannot soft-delete vendor A's profile, even within the same tenant (404, never confirms existence)", async () => {
    const { deleteProfileImpl } = await import(
      "@/controllers/vendor/openings/deleteProfileImpl.js"
    );

    findFirstProfile.mockResolvedValue({
      id: 1,
      uploadedBy: "vendor-A",
      opening: { tenantId: "tenant-A" },
    });

    const req = {
      params: { id: "opening-1", profileId: "1" },
      user: { id: "vendor-B", role: "IT_VENDOR", tenant: { tenantId: "tenant-A" } },
    } as any;
    const res = mockRes();

    await deleteProfileImpl(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });
});
