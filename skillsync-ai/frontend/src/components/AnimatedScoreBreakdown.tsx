import { useEffect, useRef, useState } from "react";
import type { Candidate } from "../types";

interface ScoreBarProps {
  label: string;
  value: number;
  weight: string;
  delayMs: number;
}

function barColor(value: number): string {
  if (value >= 0.8) return "bg-emerald-500";
  if (value >= 0.5) return "bg-amber-400";
  return "bg-rose-500";
}

function ScoreBar({ label, value, weight, delayMs }: ScoreBarProps) {
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setWidth(value * 100), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between text-sm">
        <span className="font-medium text-slate-200">{label}</span>
        <span className="text-slate-400">
          <span className="font-mono text-slate-100">{Math.round(value * 100)}%</span>{" "}
          <span className="text-xs text-slate-500">(&times; {weight})</span>
        </span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className={`h-full rounded-full ${barColor(value)} transition-[width] duration-700 ease-out`}
          style={{ width: `${width}%` }}
        />
      </div>
    </div>
  );
}

function recommendationTone(rec: string | null | undefined) {
  switch (rec) {
    case "Recommended":
      return { ring: "ring-emerald-400/40", text: "text-emerald-400", stroke: "#34d399" };
    case "Borderline":
      return { ring: "ring-amber-400/40", text: "text-amber-300", stroke: "#fbbf24" };
    default:
      return { ring: "ring-rose-400/40", text: "text-rose-400", stroke: "#fb7185" };
  }
}

function ScoreGauge({ score, recommendation }: { score: number; recommendation: string | null | undefined }) {
  const [dashOffset, setDashOffset] = useState(circumference());
  const tone = recommendationTone(recommendation);

  function circumference() {
    return 2 * Math.PI * 42;
  }

  useEffect(() => {
    const c = circumference();
    const timer = setTimeout(() => setDashOffset(c * (1 - score)), 120);
    return () => clearTimeout(timer);
  }, [score]);

  return (
    <div className={`relative flex h-32 w-32 shrink-0 items-center justify-center rounded-full ring-4 ${tone.ring}`}>
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" strokeWidth="8" className="text-slate-800" />
        <circle
          cx="50"
          cy="50"
          r="42"
          fill="none"
          stroke={tone.stroke}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference()}
          strokeDashoffset={dashOffset}
          className="transition-[stroke-dashoffset] duration-1000 ease-out"
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className="text-2xl font-bold text-slate-50">{Math.round(score * 100)}</span>
        <span className="text-[10px] uppercase tracking-wide text-slate-500">match</span>
      </div>
    </div>
  );
}

export function AnimatedScoreBreakdown({ candidate }: { candidate: Candidate }) {
  const revealRef = useRef<HTMLDivElement>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setRevealed(true));
    return () => cancelAnimationFrame(id);
  }, []);

  if (candidate.finalScore == null) return null;
  const tone = recommendationTone(candidate.recommendation);

  return (
    <div
      ref={revealRef}
      className={`grid grid-cols-1 gap-6 rounded-xl border border-slate-800 bg-slate-900/60 p-5 transition-all duration-500 sm:grid-cols-[8rem_1fr] ${
        revealed ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"
      }`}
    >
      <div className="flex flex-col items-center gap-2">
        <ScoreGauge score={candidate.finalScore} recommendation={candidate.recommendation} />
        <span className={`text-sm font-semibold ${tone.text}`}>{candidate.recommendation}</span>
      </div>

      <div className="space-y-3">
        <ScoreBar label="Skill match" value={candidate.skillMatchScore ?? 0} weight="0.5" delayMs={100} />
        <ScoreBar label="Experience match" value={candidate.experienceMatchScore ?? 0} weight="0.3" delayMs={250} />
        <ScoreBar label="Location match" value={candidate.locationMatchScore ?? 0} weight="0.2" delayMs={400} />

        {candidate.extractedSkills && candidate.extractedSkills.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {candidate.extractedSkills.map((skill) => (
              <span
                key={skill}
                className="rounded-full bg-brand-500/15 px-2.5 py-0.5 text-xs font-medium text-brand-300"
              >
                {skill}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
