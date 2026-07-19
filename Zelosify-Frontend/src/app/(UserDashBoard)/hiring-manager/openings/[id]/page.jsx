"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import useHiringManagerOpenings from "@/hooks/HiringManagerOpenings/useHiringManagerOpenings";
import VirtualizedProfileList from "@/components/ContractModule/VirtualizedProfileList";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/UI/shadcn/card";
import { Skeleton } from "@/components/UI/shadcn/skeleton";
import { Button } from "@/components/UI/shadcn/button";

export default function HiringManagerOpeningProfilesPage() {
  const params = useParams();
  const router = useRouter();
  const openingId = params?.id;

  const {
    profiles,
    currentOpening,
    isProfilesLoading,
    actioningProfileId,
    handleFetchProfiles,
    handleShortlist,
    handleReject,
  } = useHiringManagerOpenings();

  useEffect(() => {
    if (openingId) {
      handleFetchProfiles(openingId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openingId]);

  const onShortlist = async (profileId) => {
    try {
      await handleShortlist(profileId).unwrap?.();
      toast.success("Candidate shortlisted");
    } catch {
      // handleShortlist may not return a thunk with .unwrap in all setups;
      // the hook already reflects state via optimistic updates, so ignore.
    }
  };

  const onReject = async (profileId) => {
    try {
      await handleReject(profileId).unwrap?.();
      toast.success("Candidate rejected");
    } catch {
      // no-op, hook manages state
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Button
            variant="ghost"
            size="sm"
            className="mb-2 -ml-2"
            onClick={() => router.push("/hiring-manager/openings")}
          >
            &larr; Back to My Openings
          </Button>
          <h1 className="text-2xl font-bold text-foreground">
            {currentOpening?.title || "Submitted Candidates"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {currentOpening ? (
              <>
                {currentOpening.location || "—"}
                {currentOpening.contractType
                  ? ` · ${currentOpening.contractType}`
                  : ""}
                {currentOpening.experienceMin != null
                  ? ` · ${currentOpening.experienceMin}${
                      currentOpening.experienceMax != null
                        ? `–${currentOpening.experienceMax}`
                        : "+"
                    } yrs`
                  : ""}
              </>
            ) : (
              "Loading opening…"
            )}
            {!isProfilesLoading ? ` · ${profiles.length} candidate(s)` : ""}
          </p>
        </div>
      </div>

      {isProfilesLoading && (
        <div className="flex flex-col gap-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Card key={`profile-skeleton-${idx}`}>
              <CardHeader>
                <CardTitle>
                  <Skeleton className="h-5 w-1/3" />
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-8 w-40" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {!isProfilesLoading && profiles.length === 0 && (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No candidates submitted yet.
          </CardContent>
        </Card>
      )}

      {!isProfilesLoading && profiles.length > 0 && (
        <VirtualizedProfileList
          profiles={profiles}
          onShortlist={onShortlist}
          onReject={onReject}
          actioningProfileId={actioningProfileId}
        />
      )}
    </div>
  );
}
