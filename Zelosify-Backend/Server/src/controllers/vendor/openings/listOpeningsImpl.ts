import type { Response } from "express";
import prisma from "../../../config/prisma/prisma.js";
import { tenantScope } from "../../../utils/RBAC/tenantScope.js";
import type {
  AuthenticatedRequest,
  ApiResponse,
} from "../../../types/typeIndex.js";

/**
 * GET /api/v1/vendor/openings
 *
 * Paginated, tenant-scoped list of openings visible to any IT_VENDOR user in the
 * caller's tenant (vendors see every opening in their tenant, not just ones tied
 * to a particular hiring manager). Returns only the columns the vendor list view
 * needs: title, location, contractType, postedDate, hiring manager name.
 */
export async function listOpeningsImpl(
  req: AuthenticatedRequest,
  res: Response<ApiResponse>
): Promise<void> {
  const page = Math.max(parseInt(String(req.query.page ?? "1"), 10) || 1, 1);
  const limit = Math.max(
    parseInt(String(req.query.limit ?? "10"), 10) || 10,
    1
  );
  const skip = (page - 1) * limit;

  const where = { ...tenantScope(req) };

  const [openings, total] = await prisma.$transaction([
    prisma.opening.findMany({
      where,
      skip,
      take: limit,
      orderBy: { postedDate: "desc" },
      select: {
        id: true,
        title: true,
        location: true,
        contractType: true,
        postedDate: true,
        hiringManager: {
          select: { firstName: true, lastName: true },
        },
      },
    }),
    prisma.opening.count({ where }),
  ]);

  const data = openings.map((opening) => ({
    id: opening.id,
    title: opening.title,
    location: opening.location,
    contractType: opening.contractType,
    postedDate: opening.postedDate,
    hiringManagerName: `${opening.hiringManager.firstName ?? ""} ${
      opening.hiringManager.lastName ?? ""
    }`.trim(),
  }));

  res.status(200).json({
    status: "success",
    message: "Openings fetched successfully",
    data,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(Math.ceil(total / limit), 1),
    },
  });
}
