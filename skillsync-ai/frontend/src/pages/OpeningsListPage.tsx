import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { api, ApiError } from "../lib/api";
import type { Opening } from "../types";

const CONTRACT_TYPES = ["W2", "C2C", "1099", "FULL_TIME"] as const;

export function OpeningsListPage() {
  const { user } = useAuth();
  const [openings, setOpenings] = useState<Opening[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  async function load() {
    setLoading(true);
    const data = await api.get<Opening[]>("/openings");
    setOpenings(data);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-50">Open contract roles</h1>
          <p className="text-sm text-slate-400">
            {user?.role === "HIRING_MANAGER" ? "Manage your openings and review AI-scored candidates." : "Submit candidates for review."}
          </p>
        </div>
        {user?.role === "HIRING_MANAGER" && (
          <button
            onClick={() => setShowForm((s) => !s)}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700"
          >
            {showForm ? "Cancel" : "+ New opening"}
          </button>
        )}
      </div>

      {showForm && <CreateOpeningForm onCreated={() => { setShowForm(false); load(); }} />}

      {loading ? (
        <p className="text-sm text-slate-500">Loading...</p>
      ) : openings.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-800 p-8 text-center text-sm text-slate-500">
          No openings yet.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {openings.map((opening) => (
            <Link
              key={opening.id}
              to={`/openings/${opening.id}`}
              className="rounded-xl border border-slate-800 bg-slate-900/50 p-5 transition hover:border-brand-500/50 hover:bg-slate-900"
            >
              <div className="mb-2 flex items-start justify-between">
                <h2 className="font-semibold text-slate-100">{opening.title}</h2>
                <span className="rounded bg-slate-800 px-2 py-0.5 text-xs text-slate-400">{opening.contractType}</span>
              </div>
              <p className="mb-3 text-sm text-slate-500">
                {opening.location} &middot; {opening.experienceMin}
                {opening.experienceMax ? `-${opening.experienceMax}` : "+"} yrs
              </p>
              <div className="flex flex-wrap gap-1.5">
                {opening.requiredSkills.slice(0, 4).map((skill) => (
                  <span key={skill} className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
                    {skill}
                  </span>
                ))}
              </div>
              {typeof opening._count?.candidates === "number" && (
                <p className="mt-3 text-xs text-slate-500">{opening._count.candidates} candidate(s) submitted</p>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function CreateOpeningForm({ onCreated }: { onCreated: () => void }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("Remote");
  const [contractType, setContractType] = useState<(typeof CONTRACT_TYPES)[number]>("C2C");
  const [experienceMin, setExperienceMin] = useState(2);
  const [experienceMax, setExperienceMax] = useState<number | "">("");
  const [skillsText, setSkillsText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await api.post("/openings", {
        title,
        description,
        location,
        contractType,
        experienceMin: Number(experienceMin),
        experienceMax: experienceMax === "" ? null : Number(experienceMax),
        requiredSkills: skillsText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      });
      onCreated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mb-8 space-y-3 rounded-xl border border-slate-800 bg-slate-900/50 p-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <input
          required
          placeholder="Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-brand-500"
        />
        <input
          required
          placeholder="Location (or Remote)"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-brand-500"
        />
      </div>
      <textarea
        required
        placeholder="Description (10+ characters)"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        rows={2}
        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-brand-500"
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <select
          value={contractType}
          onChange={(e) => setContractType(e.target.value as typeof contractType)}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-brand-500"
        >
          {CONTRACT_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <input
          type="number"
          min={0}
          placeholder="Min years"
          value={experienceMin}
          onChange={(e) => setExperienceMin(Number(e.target.value))}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-brand-500"
        />
        <input
          type="number"
          min={0}
          placeholder="Max years (optional)"
          value={experienceMax}
          onChange={(e) => setExperienceMax(e.target.value === "" ? "" : Number(e.target.value))}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-brand-500"
        />
      </div>
      <input
        required
        placeholder="Required skills, comma separated (React, TypeScript, AWS)"
        value={skillsText}
        onChange={(e) => setSkillsText(e.target.value)}
        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-brand-500"
      />
      {error && <p className="text-sm text-rose-400">{error}</p>}
      <button
        type="submit"
        disabled={submitting}
        className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
      >
        {submitting ? "Creating..." : "Create opening"}
      </button>
    </form>
  );
}
