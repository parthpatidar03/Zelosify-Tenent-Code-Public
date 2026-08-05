import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export function Navbar() {
  const { user, logout } = useAuth();

  return (
    <header className="border-b border-slate-800 bg-slate-950/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link to="/" className="flex items-center gap-2 text-lg font-semibold text-slate-50">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-sm font-bold">S</span>
          SkillSync <span className="text-brand-400">AI</span>
        </Link>
        {user && (
          <div className="flex items-center gap-4 text-sm">
            <span className="text-slate-400">
              {user.name} <span className="text-slate-600">&middot;</span>{" "}
              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-xs text-slate-300">
                {user.role === "HIRING_MANAGER" ? "Hiring Manager" : "Vendor"}
              </span>
            </span>
            <button onClick={logout} className="text-slate-400 transition hover:text-slate-100">
              Log out
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
