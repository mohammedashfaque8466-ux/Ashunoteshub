import React, { useState } from "react";
import { Ban, CheckCircle2, KeyRound, Lock, Plus, ShieldCheck, X } from "lucide-react";
import { RoleBadge } from "../components/RoleBadge";
import { AccountStatus, User, UserRole } from "../types";

interface UsersPageProps {
  currentUser: User;
  users: User[];
  onUpdateUser: (id: string, patch: { status?: AccountStatus; role?: UserRole }) => void;
  onCreateUser: (newUser: {
    full_name: string;
    email: string;
    password: string;
    role: UserRole;
    semester_label: string;
  }) => void;
  onResetPassword: (id: string, newPassword: string) => Promise<void> | void;
}

export const UsersPage: React.FC<UsersPageProps> = ({
  currentUser,
  users,
  onUpdateUser,
  onCreateUser,
  onResetPassword,
}) => {
  const [filter, setFilter] = useState<"all" | AccountStatus>("all");
  const [showModal, setShowModal] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("student");
  const [semester, setSemester] = useState("Semester 1");

  // Super Admin password reset modal
  const [resetTarget, setResetTarget] = useState<User | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState("");
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const [resetBusy, setResetBusy] = useState(false);

  const filtered = filter === "all" ? users : users.filter((u) => u.status === filter);
  const pendingCount = users.filter((u) => u.status === "pending").length;

  const canModify = (target: User) => {
    if (currentUser.role === "super_admin") return true;
    // Strict hierarchy: Admin/Moderator has NO control over Super Admin or other Admins
    if (target.role === "super_admin" || target.is_protected) return false;
    if (target.role === "admin") return false;
    return true;
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) return;
    onCreateUser({
      full_name: fullName.trim(),
      email: email.trim().toLowerCase(),
      password: password || "StudyHub@2026!",
      role,
      semester_label: semester,
    });
    setFullName("");
    setEmail("");
    setPassword("");
    setRole("student");
    setShowModal(false);
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget || resetPasswordVal.length < 8) return;
    setResetBusy(true);
    try {
      await onResetPassword(resetTarget.id, resetPasswordVal);
      setResetNotice(`Password updated for ${resetTarget.email}`);
      setResetTarget(null);
      setResetPasswordVal("");
      setTimeout(() => setResetNotice(null), 4000);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Could not reset password.");
    } finally {
      setResetBusy(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(["all", "pending", "approved", "suspended"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold border capitalize ${
                filter === tab
                  ? "bg-violet-500/20 border-violet-400/40 text-violet-200"
                  : "bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-white"
              }`}
            >
              {tab}
              {tab === "pending" && pendingCount > 0 ? ` (${pendingCount})` : ""}
            </button>
          ))}
        </div>

        {currentUser.role === "super_admin" && (
          <button
            onClick={() => setShowModal(true)}
            className="btn-primary rounded-xl px-4 py-2 text-xs font-semibold inline-flex items-center gap-2"
          >
            <Plus className="h-4 w-4" /> Create User
          </button>
        )}
      </div>

      {/* Hierarchy Protection Banner */}
      <div className="rounded-2xl border border-cyan-400/25 bg-cyan-500/[0.06] px-4 py-3 text-xs text-cyan-100 flex items-center gap-2.5">
        <ShieldCheck className="h-4 w-4 text-cyan-300 shrink-0" />
        <span>
          <strong>RBAC Hierarchy Enforced:</strong> Admin / Moderator accounts can manage approved students and content, but have{" "}
          <strong>zero control</strong> over the protected Super Admin account.
        </span>
      </div>

      {resetNotice && (
        <div className="rounded-2xl border border-emerald-400/35 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{resetNotice}</span>
        </div>
      )}

      {/* Directory Table */}
      <div className="glass-panel rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.07] text-[11px] uppercase tracking-wider text-slate-400 bg-white/[0.02]">
                <th className="px-5 py-3.5">Member</th>
                <th className="px-5 py-3.5">Role</th>
                <th className="px-5 py-3.5">Semester</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] text-sm">
              {filtered.map((u) => {
                const editable = canModify(u);
                return (
                  <tr key={u.id} className="hover:bg-white/[0.025] transition-colors">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.07] border border-white/10 text-xs font-bold text-white">
                          {u.avatar_initials}
                        </div>
                        <div>
                          <div className="font-semibold text-white flex items-center gap-1.5">
                            {u.full_name}
                            {u.is_protected && (
                              <span title="Protected Super Admin">
                                <Lock className="h-3.5 w-3.5 text-violet-300" />
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-400">{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      {currentUser.role === "super_admin" && !u.is_protected ? (
                        <select
                          value={u.role}
                          onChange={(e) => onUpdateUser(u.id, { role: e.target.value as UserRole })}
                          className="input-obsidian rounded-lg px-2.5 py-1 text-xs"
                        >
                          <option value="student">Student</option>
                          <option value="admin">Admin / Moderator</option>
                        </select>
                      ) : (
                        <RoleBadge role={u.role} compact />
                      )}
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-400">{u.semester_label || "—"}</td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize ${
                          u.status === "approved"
                            ? "bg-emerald-500/15 border-emerald-400/35 text-emerald-300"
                            : u.status === "pending"
                            ? "bg-amber-500/15 border-amber-400/35 text-amber-300"
                            : "bg-rose-500/15 border-rose-400/35 text-rose-300"
                        }`}
                      >
                        {u.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      {!editable ? (
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                          <Lock className="h-3 w-3" /> Locked
                        </span>
                      ) : u.is_protected ? (
                        <span className="text-[11px] text-violet-300">Full Control</span>
                      ) : (
                        <div className="inline-flex items-center gap-2">
                          {u.status !== "approved" && (
                            <button
                              onClick={() => onUpdateUser(u.id, { status: "approved" })}
                              className="rounded-lg border border-emerald-400/35 bg-emerald-500/15 hover:bg-emerald-500/25 px-2.5 py-1 text-xs font-medium text-emerald-200 inline-flex items-center gap-1"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                            </button>
                          )}
                          {u.status === "approved" && (
                            <button
                              onClick={() => onUpdateUser(u.id, { status: "suspended" })}
                              className="rounded-lg border border-rose-400/35 bg-rose-500/10 hover:bg-rose-500/20 px-2.5 py-1 text-xs font-medium text-rose-200 inline-flex items-center gap-1"
                            >
                              <Ban className="h-3.5 w-3.5" /> Suspend
                            </button>
                          )}
                          {currentUser.role === "super_admin" && (
                            <button
                              onClick={() => {
                                setResetTarget(u);
                                setResetPasswordVal("");
                              }}
                              title="Set new password"
                              className="rounded-lg border border-violet-400/35 bg-violet-500/15 hover:bg-violet-500/25 px-2.5 py-1 text-xs font-medium text-violet-200 inline-flex items-center gap-1"
                            >
                              <KeyRound className="h-3.5 w-3.5" /> Reset PW
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create User Modal (Super Admin Only) */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="glass-panel w-full max-w-md rounded-3xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-bold text-white">Create Approved User</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Full Name</label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Priya Nair"
                  className="input-obsidian w-full rounded-xl px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="priya@college.edu"
                  className="input-obsidian w-full rounded-xl px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Initial Password (min 8 chars)</label>
                <input
                  type="password"
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="input-obsidian w-full rounded-xl px-3.5 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Role</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="input-obsidian w-full rounded-xl px-3 py-2 text-sm"
                  >
                    <option value="student">Student</option>
                    <option value="admin">Admin / Moderator</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Semester</label>
                  <input
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    className="input-obsidian w-full rounded-xl px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <button type="submit" className="btn-primary w-full rounded-xl py-2.5 text-sm font-semibold">
                Add to Ashustudy Hub
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal (Super Admin Only) */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="glass-panel w-full max-w-md rounded-3xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-bold text-white">Reset Member Password</h3>
              <button onClick={() => setResetTarget(null)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-slate-400 mb-4">
              Set a new password for <strong className="text-white">{resetTarget.full_name}</strong> ({resetTarget.email}). This also unlocks their account if it was locked.
            </p>
            <form onSubmit={handleResetSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">New Password (min 8 characters)</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={resetPasswordVal}
                  onChange={(e) => setResetPasswordVal(e.target.value)}
                  placeholder="Enter new password"
                  className="input-obsidian w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={resetBusy}
                className="btn-primary w-full rounded-xl py-2.5 text-sm font-semibold disabled:opacity-60"
              >
                {resetBusy ? "Updating..." : "Save New Password"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
