import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { api, ApiError } from "../lib/api";
import { getSocket } from "../lib/socket";
import { AnimatedScoreBreakdown } from "../components/AnimatedScoreBreakdown";
import { PipelineStepper } from "../components/PipelineStepper";
import type { Candidate, Opening, PipelineUpdateEvent } from "../types";

const SAMPLE_RESUME = `Senior Software Engineer with 5 years of experience building web applications.
Core stack: React, TypeScript, Node.js, and REST APIs, with some exposure to AWS and Docker.
Based in Austin, TX. Comfortable working across the stack from database to UI.`;

export function OpeningDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [opening, setOpening] = useState<Opening | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    if (!id) return;
    const [openingRes, candidatesRes] = await Promise.all([
      api.get<Opening>(`/openings/${id}`),
      api.get<Candidate[]>(`/openings/${id}/candidates`),
    ]);
    setOpening(openingRes);
    setCandidates(candidatesRes);
    setLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket || !id) return;

    function handleUpdate(event: PipelineUpdateEvent) {
      if (event.openingId !== id) return;
      setCandidates((prev) => {
        const exists = prev.some((c) => c.id === event.candidateId);
        if (!exists) return [event.candidate, ...prev];
        return prev.map((c) => (c.id === event.candidateId ? { ...c, ...event.candidate } : c));
      });
    }

    socket.on("pipeline:update", handleUpdate);
    return () => {
      socket.off("pipeline:update", handleUpdate);
    };
  }, [id]);

  if (loading || !opening) {
    return <div className="mx-auto max-w-4xl px-6 py-10 text-sm text-slate-500">Loading...</div>;
  }

  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <Link to="/openings" className="mb-4 inline-block text-sm text-slate-400 hover:text-slate-200">
        &larr; Back to openings
      </Link>

      <div className="mb-8 rounded-xl border border-slate-800 bg-slate-900/50 p-6">
        <div className="mb-2 flex items-start justify-between">
          <h1 className="text-xl font-semibold text-slate-50">{opening.title}</h1>
          <span className="rounded bg-slate-800 px-2 py-0.5 text-xs text-slate-400">{opening.contractType}</span>
        </div>
        <p className="mb-3 text-sm text-slate-400">{opening.description}</p>
        <p className="mb-3 text-sm text-slate-500">
          {opening.location} &middot; {opening.experienceMin}
          {opening.experienceMax ? `-${opening.experienceMax}` : "+"} yrs experience
        </p>
        <div className="flex flex-wrap gap-1.5">
          {opening.requiredSkills.map((skill) => (
            <span key={skill} className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs text-slate-300">
              {skill}
            </span>
          ))}
        </div>
      </div>

      {user?.role === "VENDOR" && <SubmitCandidateForm openingId={opening.id} onSubmitted={load} />}

      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-400">
        {user?.role === "HIRING_MANAGER" ? "Candidates" : "Your submissions"}
      </h2>

      {candidates.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-800 p-8 text-center text-sm text-slate-500">
          No candidates yet.
        </p>
      ) : (
        <div className="space-y-4">
          {candidates.map((candidate) => (
            <CandidateCard key={candidate.id} candidate={candidate} canReview={user?.role === "HIRING_MANAGER"} />
          ))}
        </div>
      )}
    </div>
  );
}

function SubmitCandidateForm({ openingId, onSubmitted }: { openingId: string; onSubmitted: () => void }) {
  const [name, setName] = useState("");
  const [resumeText, setResumeText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await api.post(`/openings/${openingId}/candidates`, { name, resumeText });
      setName("");
      setResumeText("");
      onSubmitted();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mb-8 space-y-3 rounded-xl border border-slate-800 bg-slate-900/50 p-5">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400">Submit a candidate</h2>
      <input
        required
        placeholder="Candidate name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-brand-500"
      />
      <div>
        <div className="mb-1 flex items-center justify-between">
          <label className="text-sm text-slate-300">Resume text (paste or type)</label>
          <button
            type="button"
            onClick={() => setResumeText(SAMPLE_RESUME)}
            className="text-xs text-brand-400 hover:underline"
          >
            Use sample resume
          </button>
        </div>
        <textarea
          required
          minLength={20}
          rows={4}
          value={resumeText}
          onChange={(e) => setResumeText(e.target.value)}
          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-brand-500"
        />
      </div>
      {error && <p className="text-sm text-rose-400">{error}</p>}
      <button
        type="submit"
        disabled={submitting}
        className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
      >
        {submitting ? "Submitting..." : "Submit candidate"}
      </button>
    </form>
  );
}

function CandidateCard({ candidate, canReview }: { candidate: Candidate; canReview: boolean }) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(candidate.status);

  async function updateStatus(next: "SHORTLISTED" | "REJECTED") {
    setBusy(true);
    try {
      await api.patch(`/candidates/${candidate.id}/status`, { status: next });
      setStatus(next);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950 p-5">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h3 className="font-medium text-slate-100">{candidate.name}</h3>
          <span
            className={`text-xs ${
              status === "SHORTLISTED"
                ? "text-emerald-400"
                : status === "REJECTED"
                  ? "text-rose-400"
                  : "text-slate-500"
            }`}
          >
            {status}
          </span>
        </div>
        {canReview && status === "SUBMITTED" && candidate.pipelineStage === "DONE" && (
          <div className="flex gap-2">
            <button
              disabled={busy}
              onClick={() => updateStatus("SHORTLISTED")}
              className="rounded-lg bg-emerald-600/20 px-3 py-1.5 text-xs font-semibold text-emerald-400 transition hover:bg-emerald-600/30 disabled:opacity-50"
            >
              Shortlist
            </button>
            <button
              disabled={busy}
              onClick={() => updateStatus("REJECTED")}
              className="rounded-lg bg-rose-600/20 px-3 py-1.5 text-xs font-semibold text-rose-400 transition hover:bg-rose-600/30 disabled:opacity-50"
            >
              Reject
            </button>
          </div>
        )}
      </div>

      {candidate.pipelineStage !== "DONE" ? (
        <PipelineStepper stage={candidate.pipelineStage} />
      ) : canReview ? (
        <AnimatedScoreBreakdown candidate={candidate} />
      ) : (
        <p className="text-sm text-slate-500">Scoring complete &mdash; awaiting hiring manager review.</p>
      )}
    </div>
  );
}
