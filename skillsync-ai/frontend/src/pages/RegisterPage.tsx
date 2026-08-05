import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { ApiError } from "../lib/api";
import type { Role } from "../types";

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "HIRING_MANAGER" as Role,
    tenantSlug: "",
    tenantName: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await register(form);
      navigate("/openings");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-73px)] max-w-md flex-col justify-center px-6 py-10">
      <h1 className="mb-1 text-2xl font-semibold text-slate-50">Create an account</h1>
      <p className="mb-6 text-sm text-slate-400">
        The first hiring manager for an organization slug creates the tenant; vendors join an existing one.
      </p>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex gap-2">
          {(["HIRING_MANAGER", "VENDOR"] as Role[]).map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => update("role", role)}
              className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium transition ${
                form.role === role
                  ? "border-brand-500 bg-brand-500/10 text-brand-300"
                  : "border-slate-700 text-slate-400 hover:border-slate-600"
              }`}
            >
              {role === "HIRING_MANAGER" ? "Hiring Manager" : "Vendor"}
            </button>
          ))}
        </div>

        <div>
          <label className="mb-1 block text-sm text-slate-300">Full name</label>
          <input
            required
            value={form.name}
            onChange={(e) => update("name", e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm outline-none focus:border-brand-500"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm text-slate-300">Email</label>
          <input
            type="email"
            required
            value={form.email}
            onChange={(e) => update("email", e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm outline-none focus:border-brand-500"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm text-slate-300">Password</label>
          <input
            type="password"
            required
            minLength={8}
            value={form.password}
            onChange={(e) => update("password", e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm outline-none focus:border-brand-500"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm text-slate-300">Organization slug</label>
          <input
            required
            placeholder="acme-staffing"
            value={form.tenantSlug}
            onChange={(e) => update("tenantSlug", e.target.value.toLowerCase())}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm outline-none focus:border-brand-500"
          />
          <p className="mt-1 text-xs text-slate-500">
            {form.role === "HIRING_MANAGER"
              ? "Creates a new organization if this slug doesn't exist yet."
              : "Must match an organization a hiring manager already created."}
          </p>
        </div>
        {form.role === "HIRING_MANAGER" && (
          <div>
            <label className="mb-1 block text-sm text-slate-300">Organization display name</label>
            <input
              value={form.tenantName}
              onChange={(e) => update("tenantName", e.target.value)}
              placeholder="Acme Staffing Co."
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm outline-none focus:border-brand-500"
            />
          </div>
        )}
        {error && <p className="text-sm text-rose-400">{error}</p>}
        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-brand-600 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
        >
          {submitting ? "Creating account..." : "Create account"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-400">
        Already have an account?{" "}
        <Link to="/login" className="text-brand-400 hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
