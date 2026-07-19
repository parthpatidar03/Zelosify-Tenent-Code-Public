"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import useVendorOpenings from "@/hooks/VendorOpenings/useVendorOpenings";
import DropzoneUpload from "@/components/ContractModule/DropzoneUpload";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/UI/shadcn/card";
import { Badge } from "@/components/UI/shadcn/badge";
import { Skeleton } from "@/components/UI/shadcn/skeleton";
import { Button } from "@/components/UI/shadcn/button";
import { Separator } from "@/components/UI/shadcn/separator";
import { ArrowLeft } from "lucide-react";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL;

export default function VendorOpeningDetailPage() {
  const { id } = useParams();
  const router = useRouter();

  const {
    detail,
    isDetailLoading,
    isUploading,
    uploadResult,
    handleFetchOpeningDetail,
    handleUploadFiles,
    handleDeleteProfile,
    handleClearUploadResult,
  } = useVendorOpenings();

  useEffect(() => {
    if (id) {
      handleFetchOpeningDetail(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (!uploadResult) return;

    const succeededCount = uploadResult.succeeded?.length || 0;
    if (succeededCount > 0) {
      toast.success(
        `${succeededCount} resume${succeededCount > 1 ? "s" : ""} uploaded successfully`
      );
    }

    if (uploadResult.failed?.length) {
      uploadResult.failed.forEach((failure) => {
        toast.error(`${failure.filename}: ${failure.reason}`);
      });
    }

    handleClearUploadResult();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uploadResult]);

  const experienceRange =
    detail?.experienceMin != null && detail?.experienceMax != null
      ? `${detail.experienceMin}–${detail.experienceMax} years`
      : "—";

  return (
    <div className="p-6 space-y-6">
      <Button
        variant="ghost"
        size="sm"
        className="text-muted-foreground"
        onClick={() => router.push("/vendor/openings")}
      >
        <ArrowLeft className="h-4 w-4 mr-1" />
        Back to Openings
      </Button>

      {isDetailLoading && (
        <div className="space-y-4">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      )}

      {!isDetailLoading && detail && (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-xl">{detail.title}</CardTitle>
              <CardDescription>{detail.description}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
                <div>
                  <p className="text-xs text-muted-foreground">Location</p>
                  <p className="text-sm font-medium text-foreground">
                    {detail.location || "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">
                    Contract Type
                  </p>
                  <p className="text-sm font-medium text-foreground">
                    {detail.contractType || "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Experience</p>
                  <p className="text-sm font-medium text-foreground">
                    {experienceRange}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">
                    Hiring Manager
                  </p>
                  <p className="text-sm font-medium text-foreground">
                    {detail.hiringManagerName || "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">
                    Submitted Profiles
                  </p>
                  <p className="text-sm font-medium text-foreground">
                    {detail.profilesCount ?? 0}
                  </p>
                </div>
              </div>

              {Array.isArray(detail.requiredSkills) &&
                detail.requiredSkills.length > 0 && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-2">
                      Required Skills
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {detail.requiredSkills.map((skill) => (
                        <Badge key={skill} variant="secondary">
                          {skill}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">
                Upload Candidate Resumes
              </CardTitle>
              <CardDescription>
                Submit PDF or PPTX resumes for candidates you'd like to put
                forward for this opening.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <DropzoneUpload
                onUpload={(files) => handleUploadFiles(id, files)}
                isUploading={isUploading}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Your Uploaded Profiles</CardTitle>
              <CardDescription>
                Resumes you've submitted for this opening.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {(!detail.myProfiles || detail.myProfiles.length === 0) && (
                <p className="text-sm text-muted-foreground">
                  You haven't uploaded any profiles yet.
                </p>
              )}

              <div className="space-y-3">
                {detail.myProfiles?.map((profile, idx) => (
                  <div key={profile.id}>
                    {idx > 0 && <Separator className="mb-3" />}
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <p
                          className="text-sm font-medium text-foreground truncate"
                          title={profile.filename}
                        >
                          {profile.filename}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Uploaded{" "}
                          {profile.submittedAt
                            ? new Date(
                                profile.submittedAt
                              ).toLocaleDateString()
                            : "—"}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <Badge variant="outline">
                          {profile.status || "submitted"}
                        </Badge>
                        <a
                          href={`${BACKEND_URL}/vendor/profiles/${profile.id}/preview`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm text-primary underline-offset-4 hover:underline"
                        >
                          Preview
                        </a>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => handleDeleteProfile(id, profile.id)}
                        >
                          Delete
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
