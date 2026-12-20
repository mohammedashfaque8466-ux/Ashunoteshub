import React from "react";

interface StatCardProps {
  label: string;
  value: string | number;
  hint: string;
  icon: React.FC<{ className?: string }>;
  accent: "violet" | "cyan" | "emerald" | "amber" | "pink";
}

const ACCENT_MAP = {
  violet: "from-violet-500/20 to-indigo-500/5 border-violet-400/25 text-violet-300",
  cyan: "from-cyan-500/20 to-sky-500/5 border-cyan-400/25 text-cyan-300",
  emerald: "from-emerald-500/20 to-teal-500/5 border-emerald-400/25 text-emerald-300",
  amber: "from-amber-500/20 to-orange-500/5 border-amber-400/25 text-amber-300",
  pink: "from-pink-500/20 to-rose-500/5 border-pink-400/25 text-pink-300",
};

export const StatCard: React.FC<StatCardProps> = ({ label, value, hint, icon: Icon, accent }) => {
  return (
    <div className="glass-card rounded-2xl p-5 flex flex-col gap-4">
      <div className="flex items-start justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">{label}</span>
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl border bg-gradient-to-br ${ACCENT_MAP[accent]}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
      <div>
        <div className="font-display text-3xl font-bold tracking-tight text-white">{value}</div>
        <p className="mt-1 text-xs text-slate-400">{hint}</p>
      </div>
    </div>
  );
};
