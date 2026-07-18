import type { Response } from "express";
import prisma from "../../../config/prisma/prisma.js";
import { tenantScope } from "../../../utils/RBAC/tenantScope.js";
import type {
  AuthenticatedRequest,
  ApiResponse,
} from "../../../types/typeIndex.js";

/**
 * GET /api/v1/hiring-manager/openings
 *
 * Returns only the caller's own openings — filtered by tenant (tenantScope)
 * AND by hiringManagerId === req.user.id, per WP-B2. Paginated via ?page=&limit=.
 */
export async function getOpenings(
  req: AuthenticatedRequest,
  res: Response<ApiResponse>
): Promise<void> {
  const userId = req.user!.id;

  const page = Math.max(parseInt(String(req.query.page ?? "1"), 10) || 1, 1);
  const limit = Math.max(
    parseInt(String(req.query.limit ?? "10"), 10) || 10,
    1
  );
  const skip = (page - 1) * limit;

  const where = {
    ...tenantScope(req),
    hiringManagerId: userId,
  };

  const [openings, total] = await prisma.$transaction([
    prisma.opening.findMany({
      where,
      skip,
      take: limit,
      orderBy: { postedDate: "desc" },
    }),
    prisma.opening.count({ where }),
  ]);

  res.status(200).json({
    status: "success",
    message: "Openings fetched successfully",
    data: openings,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(Math.ceil(total / limit), 1),
    },
  });
}
