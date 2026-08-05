import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, setAuthToken } from "../lib/api";
import { connectSocket, disconnectSocket } from "../lib/socket";
import type { Role, User } from "../types";

interface AuthResponse {
  token: string;
  user: User;
}

interface RegisterInput {
  name: string;
  email: string;
  password: string;
  role: Role;
  tenantSlug: string;
  tenantName?: string;
}

interface AuthContextValue {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);
const STORAGE_KEY = "skillsync.auth";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AuthResponse;
      setUser(parsed.user);
      setToken(parsed.token);
      setAuthToken(parsed.token);
      connectSocket(parsed.token);
    }
    setLoading(false);
  }, []);

  function applySession(result: AuthResponse) {
    setUser(result.user);
    setToken(result.token);
    setAuthToken(result.token);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(result));
    connectSocket(result.token);
  }

  async function login(email: string, password: string) {
    const result = await api.post<AuthResponse>("/auth/login", { email, password });
    applySession(result);
  }

  async function register(input: RegisterInput) {
    const result = await api.post<AuthResponse>("/auth/register", input);
    applySession(result);
  }

  function logout() {
    setUser(null);
    setToken(null);
    setAuthToken(null);
    localStorage.removeItem(STORAGE_KEY);
    disconnectSocket();
  }

  const value = useMemo(() => ({ user, token, loading, login, register, logout }), [user, token, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
