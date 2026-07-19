"use client";

import { Card, CardContent, CardFooter } from "@/components/UI/shadcn/card";
import { Badge } from "@/components/UI/shadcn/badge";
import { Button } from "@/components/UI/shadcn/button";
import { FileText, Clock, CheckCircle2, XCircle } from "lucide-react";

/**
 * Hiring-manager profile card (Contract Module).
 *
 * Shows everything the checklist requires per profile: file name, upload date,
 * recommendation badge (🟢/🟡/🔴), score %, confidence %, explanation,
 * processing time, and Shortlist / Reject buttons.
 *
 * Scores arrive from the backend as 0–1 floats; we format them as percentages
 * at display time (the API stays canonical).
 */

function getRecommendation(profile) {
  // Not yet scored by the agent.
  if (
    profile.recommendationScore === null ||
    profile.recommendationScore === undefined
  ) {
    return { label: "Processing…", variant: "secondary", emoji: "⏳" };
  }
  const score = profile.recommendationScore;
  if (profile.recommended || score >= 0.75)
    return { label: "Recommended", variant: "success", emoji: "🟢" };
  if (score >= 0.5)
    return { label: "Borderline", variant: "warning", emoji: "🟡" };
  return { label: "Not Recommended", variant: "danger", emoji: "🔴" };
}

const pct = (v) =>
  v === null || v === undefined ? "—" : `${Math.round(v * 100)}%`;

const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "—";

export default function ProfileCard({
  profile,
  onShortlist,
  onReject,
  isActioning = false,
}) {
  const rec = getRecommendation(profile);
  const decided =
    profile.status === "SHORTLISTED" || profile.status === "REJECTED";

  return (
    <Card className="w-full">
      <CardContent className="pt-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="h-5 w-5 shrink-0 text-muted-foreground" />
            <div className="min-w-0">
              <p className="font-medium truncate" title={profile.filename}>
                {profile.filename}
              </p>
              <p className="text-xs text-muted-foreground">
                Uploaded {formatDate(profile.submittedAt)}
              </p>
            </div>
          </div>
          <Badge variant={rec.variant} className="shrink-0">
            {rec.emoji} {rec.label}
          </Badge>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-3 text-sm">
          <div>
            <p className="text-muted-foreground text-xs">Score</p>
            <p className="font-semibold">{pct(profile.recommendationScore)}</p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Confidence</p>
            <p className="font-semibold">
              {pct(profile.recommendationConfidence)}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Processing</p>
            <p className="font-semibold flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {profile.recommendationLatencyMs != null
                ? `${profile.recommendationLatencyMs} ms`
                : "—"}
            </p>
          </div>
        </div>

        {profile.recommendationReason && (
          <p className="mt-3 text-sm text-muted-foreground border-l-2 border-border pl-3">
            {profile.recommendationReason}
          </p>
        )}

        {decided && (
          <p className="mt-3 text-xs font-medium">
            Status:{" "}
            <span
              className={
                profile.status === "SHORTLISTED"
                  ? "text-green-600 dark:text-green-400"
                  : "text-red-600 dark:text-red-400"
              }
            >
              {profile.status}
            </span>
          </p>
        )}
      </CardContent>

      <CardFooter className="gap-2">
        <Button
          size="sm"
          variant="default"
          disabled={isActioning || profile.status === "SHORTLISTED"}
          onClick={() => onShortlist?.(profile.id)}
        >
          <CheckCircle2 className="h-4 w-4" /> Shortlist
        </Button>
        <Button
          size="sm"
          variant="destructive"
          disabled={isActioning || profile.status === "REJECTED"}
          onClick={() => onReject?.(profile.id)}
        >
          <XCircle className="h-4 w-4" /> Reject
        </Button>
      </CardFooter>
    </Card>
  );
}
