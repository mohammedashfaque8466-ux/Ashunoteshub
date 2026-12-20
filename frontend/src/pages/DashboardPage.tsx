import React from "react";
import {
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  Flame,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { RoleBadge } from "../components/RoleBadge";
import { StatCard } from "../components/StatCard";
import {
  AuditLog,
  PageId,
  StudyDocument,
  StudyTopic,
  Subject,
  User,
} from "../types";

interface DashboardPageProps {
  user: User;
  subjects: Subject[];
  topics: StudyTopic[];
  documents: StudyDocument[];
  users: User[];
  auditLogs: AuditLog[];
  onNavigate: (page: PageId) => void;
}

const STUDY_HOURS = [
  { day: "Mon", hrs: 2.5 },
  { day: "Tue", hrs: 3.8 },
  { day: "Wed", hrs: 2.2 },
  { day: "Thu", hrs: 4.5 },
  { day: "Fri", hrs: 3.4 },
  { day: "Sat", hrs: 5.2 },
  { day: "Sun", hrs: 4.1 },
];

export const DashboardPage: React.FC<DashboardPageProps> = ({
  user,
  subjects,
  topics,
  documents,
  users,
  auditLogs,
  onNavigate,
}) => {
  const completedTopics = topics.filter((t) => t.completed).length;
  const progressPct = topics.length ? Math.round((completedTopics / topics.length) * 100) : 0;
  const approvedDocs = documents.filter((d) => d.status === "approved").length;
  const pendingDocs = documents.filter((d) => d.status === "pending_review").length;
  const pendingUsers = users.filter((u) => u.status === "pending").length;
  const maxHrs = Math.max(...STUDY_HOURS.map((d) => d.hrs));

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Welcome Banner */}
      <div className="glass-panel rounded-3xl p-6 sm:p-7 relative overflow-hidden">
        <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-violet-600/20 blur-3xl" />
        <div className="pointer-events-none absolute right-24 -bottom-16 h-48 w-48 rounded-full bg-cyan-500/15 blur-3xl" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-5">
          <div>
            <div className="flex flex-wrap items-center gap-2.5 mb-2">
              <RoleBadge role={user.role} />
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/25 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-200">
                <Flame className="h-3 w-3" /> 12-day study streak
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Welcome back, <span className="text-gradient">{user.full_name.split(" ")[0]}</span>
            </h2>
            <p className="mt-1.5 text-sm text-slate-400 max-w-2xl">
              {user.role === "super_admin"
                ? "You have full command over semesters, subjects, user approvals, security policies, and PostgreSQL backups."
                : user.role === "admin"
                ? "Moderate pending student PDFs, help approved users, and keep study resources organized."
                : "Continue your assigned courses, quiz yourself with mock exams, and ask the Ollama + RAG tutor."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              onClick={() => onNavigate("ai-tutor")}
              className="btn-primary rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold inline-flex items-center gap-2"
            >
              <Sparkles className="h-4 w-4" /> Ask AI Tutor
            </button>
            <button
              onClick={() => onNavigate("exams")}
              className="rounded-xl border border-white/15 bg-white/[0.05] hover:bg-white/[0.09] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white inline-flex items-center gap-2 transition-colors"
            >
              <ClipboardCheck className="h-4 w-4 text-cyan-300" /> Take Mock Exam
            </button>
          </div>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Active Subjects"
          value={subjects.length}
          hint={`${completedTopics}/${topics.length} topics mastered (${progressPct}%)`}
          icon={BookOpen}
          accent="violet"
        />
        <StatCard
          label="Verified PDFs"
          value={approvedDocs}
          hint={pendingDocs > 0 ? `${pendingDocs} awaiting moderator review` : "All uploads RAG indexed"}
          icon={FileText}
          accent="cyan"
        />
        {user.role !== "student" ? (
          <StatCard
            label="Pending Approvals"
            value={pendingUsers}
            hint={`${users.length} total accounts in directory`}
            icon={Users}
            accent="amber"
          />
        ) : (
          <StatCard
            label="Study Progress"
            value={`${progressPct}%`}
            hint="Keep completing topics each week"
            icon={CheckCircle2}
            accent="emerald"
          />
        )}
        <StatCard
          label="Security Shield"
          value="Active"
          hint="bcrypt • JWT • Rate Limit • CSP"
          icon={ShieldCheck}
          accent="emerald"
        />
      </div>

      {/* Main Split: Weekly Study Chart + Action Queue */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7 glass-panel rounded-2xl p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="font-display text-base font-bold text-white">Weekly Study Momentum</h3>
              <p className="text-xs text-slate-400">25.7 focused hours logged across 3 semesters</p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs text-slate-300">
              <Clock className="h-3.5 w-3.5 text-cyan-300" /> Avg 3.7h / day
            </span>
          </div>

          <div className="grid grid-cols-7 gap-3 items-end h-48 pt-4">
            {STUDY_HOURS.map((bar) => {
              const heightPct = Math.max(18, Math.round((bar.hrs / maxHrs) * 100));
              return (
                <div key={bar.day} className="flex flex-col items-center gap-2 h-full justify-end group">
                  <span className="text-[11px] font-mono text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity">
                    {bar.hrs}h
                  </span>
                  <div className="w-full max-w-[44px] h-full flex items-end rounded-xl bg-white/[0.03] border border-white/[0.05] overflow-hidden p-1">
                    <div
                      style={{ height: `${heightPct}%` }}
                      className="w-full rounded-lg bg-gradient-to-t from-violet-600 via-indigo-500 to-cyan-400 transition-all duration-500 group-hover:brightness-115 shadow-[0_0_20px_-6px_rgba(99,102,241,0.8)]"
                    />
                  </div>
                  <span className="text-xs font-medium text-slate-400">{bar.day}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 glass-panel rounded-2xl p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-base font-bold text-white">Quick Actions</h3>
            <span className="text-[11px] text-slate-400">Role-scoped</span>
          </div>

          <div className="space-y-2.5 flex-1">
            {[
              {
                label: "Browse Courses & Check Off Topics",
                meta: `${progressPct}% complete`,
                page: "courses" as PageId,
                show: true,
              },
              {
                label: "Upload & Verify Study PDF",
                meta: `${pendingDocs} pending moderation`,
                page: "library" as PageId,
                show: true,
              },
              {
                label: "Review Pending Account Approvals",
                meta: `${pendingUsers} waiting`,
                page: "users" as PageId,
                show: user.role !== "student",
              },
              {
                label: "Inspect Security Audit Logs & Backups",
                meta: `${auditLogs.length} events logged`,
                page: "security" as PageId,
                show: user.role === "super_admin",
              },
            ]
              .filter((a) => a.show)
              .map((action) => (
                <button
                  key={action.label}
                  onClick={() => onNavigate(action.page)}
                  className="w-full rounded-xl border border-white/[0.07] bg-white/[0.03] hover:bg-white/[0.06] hover:border-violet-400/35 px-4 py-3.5 flex items-center justify-between transition-all text-left group"
                >
                  <div>
                    <div className="text-sm font-medium text-slate-100">{action.label}</div>
                    <div className="text-xs text-slate-400 mt-0.5">{action.meta}</div>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-slate-500 group-hover:text-violet-300 transition-colors" />
                </button>
              ))}
          </div>
        </div>
      </div>

      {/* Subject Progress Strip */}
      <div className="glass-panel rounded-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display text-base font-bold text-white">Subject Mastery</h3>
          <button onClick={() => onNavigate("courses")} className="text-xs font-medium text-violet-300 hover:text-violet-200">
            View all courses →
          </button>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {subjects.slice(0, 3).map((subj) => {
            const subTopics = topics.filter((t) => t.subject_id === subj.id);
            const done = subTopics.filter((t) => t.completed).length;
            const pct = subTopics.length ? Math.round((done / subTopics.length) * 100) : 0;
            return (
              <div key={subj.id} className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4">
                <div className="flex items-center justify-between">
                  <span
                    className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md border"
                    style={{
                      color: subj.accent_color,
                      borderColor: `${subj.accent_color}55`,
                      backgroundColor: `${subj.accent_color}1a`,
                    }}
                  >
                    {subj.code}
                  </span>
                  <span className="text-xs font-mono text-slate-400">{pct}%</span>
                </div>
                <div className="mt-3 font-display text-sm font-bold text-white">{subj.title}</div>
                <div className="mt-3 h-1.5 w-full rounded-full bg-white/[0.07] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${pct}%`, backgroundColor: subj.accent_color }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
