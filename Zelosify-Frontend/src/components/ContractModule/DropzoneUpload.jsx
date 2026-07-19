"use client";

import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { Button } from "@/components/UI/shadcn/button";
import { UploadCloud, FileText, X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Drag-and-drop multi-file upload for candidate resumes (Contract Module).
 *
 * Accepts PDF and PPTX only, supports multiple files, shows a staged list the
 * user can remove from before submitting, and delegates the actual upload to
 * the parent via onUpload(files). Client-side type filtering is a convenience;
 * the backend re-validates every file (never trust the client).
 */

const ACCEPT = {
  "application/pdf": [".pdf"],
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": [
    ".pptx",
  ],
};

export default function DropzoneUpload({ onUpload, isUploading = false }) {
  const [staged, setStaged] = useState([]);
  const [rejected, setRejected] = useState([]);

  const onDrop = useCallback((accepted, fileRejections) => {
    setStaged((prev) => {
      const names = new Set(prev.map((f) => f.name));
      const deduped = accepted.filter((f) => !names.has(f.name));
      return [...prev, ...deduped];
    });
    setRejected(
      fileRejections.map((r) => ({
        name: r.file.name,
        reason: r.errors?.[0]?.message || "Unsupported file",
      }))
    );
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: ACCEPT,
    multiple: true,
  });

  const removeStaged = (name) =>
    setStaged((prev) => prev.filter((f) => f.name !== name));

  const handleSubmit = async () => {
    if (staged.length === 0) return;
    await onUpload(staged);
    setStaged([]);
  };

  return (
    <div className="space-y-4">
      <div
        {...getRootProps()}
        className={cn(
          "flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-8 text-center cursor-pointer transition-colors",
          isDragActive
            ? "border-primary bg-primary/5"
            : "border-border hover:border-primary/50"
        )}
      >
        <input {...getInputProps()} />
        <UploadCloud className="h-10 w-10 text-muted-foreground mb-2" />
        <p className="text-sm font-medium">
          {isDragActive
            ? "Drop the resumes here…"
            : "Drag & drop resumes here, or click to browse"}
        </p>
        <p className="text-xs text-muted-foreground mt-1">PDF or PPTX</p>
      </div>

      {rejected.length > 0 && (
        <div className="text-xs text-red-600 dark:text-red-400">
          {rejected.map((r) => (
            <p key={r.name}>
              ✗ {r.name} — {r.reason}
            </p>
          ))}
        </div>
      )}

      {staged.length > 0 && (
        <div className="space-y-2">
          {staged.map((f) => (
            <div
              key={f.name}
              className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm"
            >
              <span className="flex items-center gap-2 min-w-0">
                <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="truncate" title={f.name}>
                  {f.name}
                </span>
                <span className="text-xs text-muted-foreground shrink-0">
                  ({(f.size / 1024).toFixed(0)} KB)
                </span>
              </span>
              <button
                type="button"
                onClick={() => removeStaged(f.name)}
                className="text-muted-foreground hover:text-foreground"
                aria-label={`Remove ${f.name}`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}

          <Button onClick={handleSubmit} disabled={isUploading} className="w-full">
            {isUploading
              ? "Uploading…"
              : `Submit ${staged.length} resume${staged.length > 1 ? "s" : ""}`}
          </Button>
        </div>
      )}
    </div>
  );
}
