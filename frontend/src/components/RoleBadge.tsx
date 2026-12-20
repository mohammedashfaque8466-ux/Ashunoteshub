import React from "react";
import { Crown, GraduationCap, ShieldCheck } from "lucide-react";
import { UserRole } from "../types";

export const ROLE_META: Record<
  UserRole,
  {
    label: string;
    shortLabel: string;
    icon: React.FC<{ className?: string }>;
    badgeClass: string;
    iconBoxClass: string;
    description: string;
  }
> = {
  super_admin: {
    label: "Super Admin – You",
    shortLabel: "Super Admin",
    icon: Crown,
    badgeClass: "bg-violet-500/15 text-violet-300 border-violet-400/35",
    iconBoxClass: "bg-violet-600/30 border-violet-400/40 text-violet-200 shadow-[0_0_24px_-6px_rgba(124,58,237,0.85)]",
    description: "Create users, approve accounts, manage permissions, subjects, semesters, backups and security settings.",
  },
  admin: {
    label: "Admin / Moderator",
    shortLabel: "Admin / Mod",
    icon: ShieldCheck,
    badgeClass: "bg-cyan-500/15 text-cyan-300 border-cyan-400/35",
    iconBoxClass: "bg-cyan-600/25 border-cyan-400/40 text-cyan-200 shadow-[0_0_24px_-6px_rgba(6,182,212,0.8)]",
    description: "Manage approved users, organize shared study resources and moderate content. No control over Super Admin.",
  },
  student: {
    label: "Student",
    shortLabel: "Student",
    icon: GraduationCap,
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-400/35",
    iconBoxClass: "bg-emerald-600/25 border-emerald-400/40 text-emerald-200 shadow-[0_0_24px_-6px_rgba(16,185,129,0.8)]",
    description: "Access assigned courses, upload permitted PDFs, study topics, ask AI questions and take mock exams.",
  },
};

export const RoleBadge: React.FC<{ role: UserRole; compact?: boolean }> = ({ role, compact = false }) => {
  const meta = ROLE_META[role];
  const Icon = meta.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.badgeClass}`}>
      <Icon className="h-3.5 w-3.5" />
      <span>{compact ? meta.shortLabel : meta.label}</span>
    </span>
  );
};
