"use client";

import { useEffect } from "react";
import { Button } from "@/components/UI/shadcn/button";
import { AlertTriangle } from "lucide-react";

export default function VendorOpeningsError({ error, reset }) {
  useEffect(() => {
    // eslint-disable-next-line no-console
    console.error(error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center gap-4 p-16 text-center">
      <AlertTriangle className="h-10 w-10 text-destructive" />
      <div className="space-y-1">
        <h2 className="text-lg font-semibold text-foreground">
          Something went wrong
        </h2>
        <p className="text-sm text-muted-foreground max-w-md">
          We couldn't load the contract openings. Please try again, and if
          the problem persists, contact support.
        </p>
      </div>
      <Button onClick={() => reset()}>Try again</Button>
    </div>
  );
}
