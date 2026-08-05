import type { PipelineStage } from "../types";

const STAGES: { key: PipelineStage; label: string }[] = [
  { key: "QUEUED", label: "Queued" },
  { key: "PARSING", label: "Parsing" },
  { key: "EXTRACTING", label: "Extracting" },
  { key: "SCORING", label: "Scoring" },
  { key: "DONE", label: "Done" },
];

export function PipelineStepper({ stage }: { stage: PipelineStage }) {
  const currentIndex = STAGES.findIndex((s) => s.key === stage);

  return (
    <div className="flex items-center gap-1.5">
      {STAGES.map((s, i) => {
        const done = i < currentIndex || stage === "DONE";
        const active = i === currentIndex && stage !== "DONE";
        return (
          <div key={s.key} className="flex items-center gap-1.5">
            <div className="flex flex-col items-center gap-1">
              <div
                className={`h-2.5 w-2.5 rounded-full transition-colors duration-300 ${
                  done ? "bg-emerald-400" : active ? "animate-pulse bg-brand-400" : "bg-slate-700"
                }`}
              />
              <span
                className={`text-[10px] uppercase tracking-wide ${
                  done || active ? "text-slate-300" : "text-slate-600"
                }`}
              >
                {s.label}
              </span>
            </div>
            {i < STAGES.length - 1 && (
              <div className={`h-px w-6 transition-colors duration-300 ${done ? "bg-emerald-400" : "bg-slate-700"}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}
