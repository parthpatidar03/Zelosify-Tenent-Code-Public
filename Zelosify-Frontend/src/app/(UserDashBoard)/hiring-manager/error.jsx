"use client";

import { Button } from "@/components/UI/shadcn/button";

export default function HiringManagerError({ error, reset }) {
  return (
    <div className="p-6">
      <div className="flex flex-col items-center justify-center gap-4 rounded-lg border border-border bg-card p-10 text-center">
        <h2 className="text-lg font-semibold text-foreground">
          Something went wrong
        </h2>
        <p className="max-w-md text-sm text-muted-foreground">
          {error?.message ||
            "We ran into an unexpected error while loading this page. Please try again."}
        </p>
        <Button onClick={() => reset()}>Try again</Button>
      </div>
    </div>
  );
}
