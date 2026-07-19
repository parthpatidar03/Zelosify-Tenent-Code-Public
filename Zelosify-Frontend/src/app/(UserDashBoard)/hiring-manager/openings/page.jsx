"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import useHiringManagerOpenings from "@/hooks/HiringManagerOpenings/useHiringManagerOpenings";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/UI/shadcn/table";
import { Card } from "@/components/UI/shadcn/card";
import { Skeleton } from "@/components/UI/shadcn/skeleton";
import { Badge } from "@/components/UI/shadcn/badge";
import { Button } from "@/components/UI/shadcn/button";

const DEFAULT_LIMIT = 10;

function statusVariant(status) {
  switch ((status || "").toLowerCase()) {
    case "open":
    case "active":
      return "success";
    case "closed":
      return "danger";
    case "draft":
      return "warning";
    default:
      return "secondary";
  }
}

function formatDate(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString();
}

export default function HiringManagerOpeningsPage() {
  const router = useRouter();
  const { openings, pagination, isLoading, handleFetchOpenings } =
    useHiringManagerOpenings();

  useEffect(() => {
    handleFetchOpenings({ page: 1, limit: DEFAULT_LIMIT });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const page = pagination?.page || 1;
  const totalPages = pagination?.totalPages || 1;

  const handlePrev = () => {
    if (page <= 1) return;
    handleFetchOpenings({ page: page - 1, limit: DEFAULT_LIMIT });
  };

  const handleNext = () => {
    if (page >= totalPages) return;
    handleFetchOpenings({ page: page + 1, limit: DEFAULT_LIMIT });
  };

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">My Openings</h1>
        <p className="text-sm text-muted-foreground">
          Openings you own. Select one to review submitted candidates.
        </p>
      </div>

      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Contract Type</TableHead>
              <TableHead>Posted Date</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading &&
              Array.from({ length: DEFAULT_LIMIT }).map((_, idx) => (
                <TableRow key={`skeleton-${idx}`}>
                  <TableCell colSpan={5}>
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))}

            {!isLoading && openings.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="py-10 text-center text-sm text-muted-foreground"
                >
                  No openings found.
                </TableCell>
              </TableRow>
            )}

            {!isLoading &&
              openings.map((opening) => (
                <TableRow
                  key={opening.id}
                  className="cursor-pointer"
                  onClick={() =>
                    router.push(`/hiring-manager/openings/${opening.id}`)
                  }
                >
                  <TableCell className="font-medium text-foreground">
                    {opening.title}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {opening.location || "-"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {opening.contractType || "-"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatDate(opening.postedDate)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusVariant(opening.status)}>
                      {opening.status || "Unknown"}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </Card>

      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Page {page} of {totalPages}
          {pagination?.total != null ? ` · ${pagination.total} total` : ""}
        </p>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handlePrev}
            disabled={isLoading || page <= 1}
          >
            Prev
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleNext}
            disabled={isLoading || page >= totalPages}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}
