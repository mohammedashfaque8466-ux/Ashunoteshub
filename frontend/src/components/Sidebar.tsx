import React from "react";
import {
  BookOpen,
  ClipboardCheck,
  FileText,
  LayoutDashboard,
  Lock,
  LogOut,
  ShieldAlert,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { PageId, User } from "../types";
import { BrandLogo } from "./BrandLogo";
import { RoleBadge } from "./RoleBadge";

interface SidebarProps {
  user: User;
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  onLogout: () => void;
  pendingUsersCount: number;
  pendingDocsCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  user,
  activePage,
  onNavigate,
  onLogout,
  pendingUsersCount,
  pendingDocsCount,
  mobileOpen,
  onCloseMobile,
}) => {
  const navItems: Array<{
    id: PageId;
    label: string;
    icon: React.FC<{ className?: string }>;
    roles: Array<User["role"]>;
    badge?: number;
  }> = [
    { id: "dashboard", label: "Command Center", icon: LayoutDashboard, roles: ["super_admin", "admin", "student"] },
    { id: "courses", label: "Courses & Topics", icon: BookOpen, roles: ["super_admin", "admin", "student"] },
    {
      id: "library",
      label: "PDF Library",
      icon: FileText,
      roles: ["super_admin", "admin", "student"],
      badge: user.role !== "student" ? pendingDocsCount : undefined,
    },
    { id: "ai-tutor", label: "AI Tutor (RAG)", icon: Sparkles, roles: ["super_admin", "admin", "student"] },
    { id: "exams", label: "Mock Exams", icon: ClipboardCheck, roles: ["super_admin", "admin", "student"] },
    {
      id: "users",
      label: "Users & Approvals",
      icon: Users,
      roles: ["super_admin", "admin"],
      badge: pendingUsersCount,
    },
    { id: "security", label: "Security & Backups", icon: ShieldAlert, roles: ["super_admin"] },
  ];

  const visibleItems = navItems.filter((item) => item.roles.includes(user.role));

  const content = (
    <aside className="flex h-full w-68 flex-col border-r border-white/[0.07] bg-[#080a14]/90 backdrop-blur-xl px-4 py-5">
      <div className="flex items-center justify-between px-2 mb-7">
        <BrandLogo />
        <button
          onClick={onCloseMobile}
          className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="mb-3 px-3 text-[11px] font-semibold uppercase tracking-widest text-slate-500">
        Workspace
      </div>

      <nav className="flex-1 space-y-1">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                onNavigate(item.id);
                onCloseMobile();
              }}
              className={`group flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                active
                  ? "bg-gradient-to-r from-violet-600/28 to-cyan-500/12 text-white border border-violet-400/30 shadow-[0_8px_24px_-14px_rgba(124,58,237,0.9)]"
                  : "text-slate-400 hover:bg-white/[0.045] hover:text-slate-100 border border-transparent"
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon className={`h-[18px] w-[18px] ${active ? "text-violet-300" : "text-slate-500 group-hover:text-slate-300"}`} />
                {item.label}
              </span>
              {item.badge && item.badge > 0 ? (
                <span className="rounded-full bg-amber-500/20 border border-amber-400/35 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                  {item.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      {/* Current User Role Card */}
      <div className="mt-6 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3.5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-cyan-500 text-sm font-bold text-white shadow-lg">
            {user.avatar_initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold text-white">{user.full_name}</div>
            <div className="truncate text-xs text-slate-400">{user.email}</div>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between gap-2">
          <RoleBadge role={user.role} compact />
          {user.is_protected && (
            <span className="inline-flex items-center gap-1 text-[11px] text-violet-300" title="Protected Super Admin">
              <Lock className="h-3 w-3" /> Protected
            </span>
          )}
        </div>
        <button
          onClick={onLogout}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] py-2 text-xs font-medium text-slate-300 hover:bg-rose-500/15 hover:border-rose-400/35 hover:text-rose-200 transition-colors"
        >
          <LogOut className="h-3.5 w-3.5" /> Sign Out
        </button>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block lg:h-screen lg:sticky lg:top-0">{content}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={onCloseMobile} />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
};
