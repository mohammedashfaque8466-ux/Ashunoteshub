import React, { useState } from "react";
import { ArrowRight, CheckCircle2, Lock, ShieldCheck, Sparkles, UserPlus } from "lucide-react";
import { BrandLogo } from "../components/BrandLogo";
import { ROLE_META } from "../components/RoleBadge";
import { useAuth } from "../context/AuthContext";
import { Semester, UserRole } from "../types";

interface LoginPageProps {
  semesters: Semester[];
  onPreviewRegister: (fullName: string, email: string, semesterLabel: string) => { ok: boolean; message: string };
}

export const LoginPage: React.FC<LoginPageProps> = ({ semesters, onPreviewRegister }) => {
  const { isLiveApi, loginLive, registerLive, enterPreviewRole } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [semester, setSemester] = useState(semesters[0]?.name || "Semester 1");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!isLiveApi) {
      if (mode === "register") {
        const res = onPreviewRegister(fullName, email, semester);
        if (res.ok) {
          setNotice(res.message);
          setFullName("");
          setEmail("");
          setPassword("");
        } else {
          setError(res.message);
        }
      } else {
        enterPreviewRole("super_admin");
      }
      return;
    }

    setBusy(true);
    try {
      if (mode === "login") {
        await loginLive(email, password);
      } else {
        const msg = await registerLive(fullName, email, password, semester);
        setNotice(msg);
        setMode("login");
        setPassword("");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  };

  const roles: UserRole[] = ["super_admin", "admin", "student"];

  return (
    <div className="aurora-bg min-h-screen flex flex-col relative overflow-hidden">
      <div className="dot-grid absolute inset-0 pointer-events-none opacity-60" />
      <div className="pointer-events-none absolute -top-24 left-1/4 h-72 w-72 rounded-full bg-violet-600/20 blur-[110px] animate-pulse-glow" />
      <div className="pointer-events-none absolute bottom-0 right-1/4 h-80 w-80 rounded-full bg-cyan-500/15 blur-[120px] animate-pulse-glow" />

      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-5 py-10 lg:px-8">
        {/* Top brand bar */}
        <div className="mb-10 flex items-center justify-between">
          <BrandLogo />
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-slate-300 backdrop-blur-md">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            Admin-Controlled • bcrypt • JWT • RAG
          </span>
        </div>
python ..\database\create_super_admin.py
        <div className="grid gap-10 lg:grid-cols-12 items-center">
          {/* Left: Hero + Role Cards mirroring user's design */}
          <div className="lg:col-span-7 space-y-7 animate-fade-in-up">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-violet-400/30 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-200 mb-5">
                <Sparkles className="h-3.5 w-3.5" /> Next-Gen Personal Study Command Center
              </div>
              <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.1]">
                Master every semester inside <span className="text-gradient">Ashustudy Hub</span>.
              </h1>
              <p className="mt-4 max-w-xl text-sm sm:text-base text-slate-400 leading-relaxed">
               Welcome to our Page
              </p>
            </div>

            <div className="space-y-3.5">
              {roles.map((role) => {
                const meta = ROLE_META[role];
                const Icon = meta.icon;
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => (!isLiveApi ? enterPreviewRole(role) : undefined)}
                    className={`w-full text-left glass-card rounded-2xl p-4 sm:p-5 flex items-start gap-4 ${
                      !isLiveApi ? "cursor-pointer group" : "cursor-default"
                    }`}
                  >
                    <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border ${meta.iconBoxClass}`}>
                      <Icon className="h-6 w-6" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h3 className="font-display text-base sm:text-lg font-bold text-white">{meta.label}</h3>
                        {role === "super_admin" && (
                          <span className="rounded-full bg-emerald-500/15 border border-emerald-400/35 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                            Full control
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs sm:text-sm text-slate-400 leading-relaxed">{meta.description}</p>
                    </div>
                    {!isLiveApi && (
                      <ArrowRight className="h-5 w-5 shrink-0 text-slate-500 group-hover:text-violet-300 group-hover:translate-x-1 transition-all mt-1" />
                    )}
                  </button>
                );
              })}
            </div>
            {!isLiveApi && (
              <p className="text-xs text-slate-400">
                ✨ <strong className="text-violet-300">Interactive Preview Mode:</strong> Click any role card above to jump right in. Connect <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] text-cyan-200">VITE_API_URL</code> on Vercel to enable live FastAPI + PostgreSQL auth.
              </p>
            )}
          </div>

          {/* Right: Auth Portal */}
          <div className="lg:col-span-5 animate-fade-in-up">
            <div className="glass-panel rounded-3xl p-6 sm:p-8">
              <div className="flex items-center gap-2 mb-6 p-1 rounded-xl bg-black/35 border border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setError(null);
                  }}
                  className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-all ${
                    mode === "login"
                      ? "bg-white/10 text-white shadow"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("register");
                    setError(null);
                  }}
                  className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-all ${
                    mode === "register"
                      ? "bg-white/10 text-white shadow"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Request Access
                </button>
              </div>

              <div className="mb-5">
                <h2 className="font-display text-2xl font-bold text-white">
                  {mode === "login" ? "Welcome back" : "Join Ashustudy Hub"}
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  {mode === "login"
                    ? "Sign in with your approved account credentials."
                    : "New student accounts require Super Admin / Admin approval."}
                </p>
              </div>

              {error && (
                <div className="mb-4 rounded-xl border border-rose-400/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                  {error}
                </div>
              )}
              {notice && (
                <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{notice}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === "register" && (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">Full Name</label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Aarav Patel"
                        className="input-obsidian w-full rounded-xl px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">Current Semester</label>
                      <select
                        value={semester}
                        onChange={(e) => setSemester(e.target.value)}
                        className="input-obsidian w-full rounded-xl px-3.5 py-2.5 text-sm"
                      >
                        {semesters.map((s) => (
                          <option key={s.id} value={s.name}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Email Address</label>
                  <input
                    type="email"
                    required={isLiveApi}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@ashustudy.hub"
                    className="input-obsidian w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
                  <input
                    type="password"
                    required={isLiveApi}
                    minLength={mode === "register" ? 8 : 6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="input-obsidian w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="btn-primary w-full rounded-xl py-3 text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {mode === "login" ? (
                    <>
                      <Lock className="h-4 w-4" /> {busy ? "Verifying..." : isLiveApi ? "Sign In Securely" : "Enter Preview as Super Admin"}
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-4 w-4" /> {busy ? "Submitting..." : "Submit Access Request"}
                    </>
                  )}
                </button>
              </form>

              <div className="mt-6 pt-5 border-t border-white/[0.07] grid grid-cols-3 gap-2 text-center">
                {[
                  { k: "Hash", v: "bcrypt-12" },
                  { k: "Tokens", v: "JWT Rotate" },
                  { k: "AI", v: "Ollama RAG" },
                ].map((item) => (
                  <div key={item.k} className="rounded-xl bg-white/[0.03] border border-white/[0.05] py-2">
                    <div className="text-[10px] uppercase tracking-wider text-slate-500">{item.k}</div>
                    <div className="font-mono text-[11px] font-semibold text-slate-200 mt-0.5">{item.v}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
