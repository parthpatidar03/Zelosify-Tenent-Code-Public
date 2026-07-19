"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import useVendorOpenings from "@/hooks/VendorOpenings/useVendorOpenings";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/UI/shadcn/table";
import { Skeleton } from "@/components/UI/shadcn/skeleton";
import { Button } from "@/components/UI/shadcn/button";

/**
 * Resolve the hiring manager display name, defensively handling either a
 * flat `hiringManagerName` string or a nested `hiringManager` object.
 */
function getHiringManagerName(opening) {
  if (!opening) return "—";
  if (opening.hiringManagerName) return opening.hiringManagerName;
  if (opening.hiringManager) {
    const { firstName, lastName } = opening.hiringManager;
    const name = [firstName, lastName].filter(Boolean).join(" ");
    return name || "—";
  }
  return "—";
}

export default function VendorOpeningsPage() {
  const router = useRouter();
  const { openings, pagination, isLoading, handleFetchOpenings } =
    useVendorOpenings();

  useEffect(() => {
    handleFetchOpenings({ page: 1, limit: 10 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const page = pagination?.page || 1;
  const totalPages = pagination?.totalPages || 1;

  const goToPage = (nextPage) => {
    if (nextPage < 1 || nextPage > totalPages) return;
    handleFetchOpenings({ page: nextPage, limit: pagination?.limit || 10 });
  };

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">
          Contract Openings
        </h1>
        <p className="text-sm text-muted-foreground">
          Browse open contract positions and submit candidate resumes.
        </p>
      </div>

      <div className="rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Contract Type</TableHead>
              <TableHead>Posted Date</TableHead>
              <TableHead>Hiring Manager Name</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading &&
              Array.from({ length: 6 }).map((_, idx) => (
                <TableRow key={`skeleton-${idx}`}>
                  <TableCell>
                    <Skeleton className="h-4 w-40" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-4 w-28" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-4 w-24" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-4 w-24" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-4 w-32" />
                  </TableCell>
                </TableRow>
              ))}

            {!isLoading && openings?.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="text-center text-muted-foreground py-8"
                >
                  No contract openings found.
                </TableCell>
              </TableRow>
            )}

            {!isLoading &&
              openings?.map((opening) => (
                <TableRow
                  key={opening.id}
                  className="cursor-pointer"
                  onClick={() => router.push(`/vendor/openings/${opening.id}`)}
                >
                  <TableCell className="font-medium text-foreground">
                    {opening.title}
                  </TableCell>
                  <TableCell>{opening.location || "—"}</TableCell>
                  <TableCell>{opening.contractType || "—"}</TableCell>
                  <TableCell>
                    {opening.postedDate
                      ? new Date(opening.postedDate).toLocaleDateString()
                      : "—"}
                  </TableCell>
                  <TableCell>{getHiringManagerName(opening)}</TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Page {page} of {totalPages || 1}
          {pagination?.total ? ` · ${pagination.total} total` : ""}
        </p>
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={isLoading || page <= 1}
            onClick={() => goToPage(page - 1)}
          >
            Prev
          </Button>
          <Button
            variant="outline"
            disabled={isLoading || page >= totalPages}
            onClick={() => goToPage(page + 1)}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}
