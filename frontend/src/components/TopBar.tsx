import React from "react";
import { Menu, ShieldCheck, Wifi, WifiOff } from "lucide-react";
import { PageId } from "../types";

const PAGE_TITLES: Record<PageId, { title: string; subtitle: string }> = {
  dashboard: { title: "Study Command Center", subtitle: "Track progress, review queues, and AI-powered insights." },
  courses: { title: "Courses & Study Topics", subtitle: "Organized by semester with progress tracking & notes." },
  library: { title: "Secure PDF Library", subtitle: "Magic-byte validated uploads indexed for Ollama + RAG." },
  "ai-tutor": { title: "AI Study Tutor", subtitle: "Ask grounded questions powered by Ollama + course PDFs." },
  exams: { title: "Mock Exams", subtitle: "Timed checkpoints with instant grading & explanations." },
  users: { title: "Access Control & Approvals", subtitle: "Approve accounts and manage roles with hierarchy locks." },
  security: { title: "Super Admin Security Center", subtitle: "Hardened policies, immutable audit logs & DB backups." },
};

interface TopBarProps {
  activePage: PageId;
  isLiveApi: boolean;
  onOpenMobile: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ activePage, isLiveApi, onOpenMobile }) => {
  const info = PAGE_TITLES[activePage];
  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#06070d]/75 backdrop-blur-xl">
      <div className="flex items-center justify-between gap-4 px-5 py-4 lg:px-8">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onOpenMobile}
            className="lg:hidden rounded-xl border border-white/10 bg-white/5 p-2 text-slate-300 hover:text-white"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate font-display text-lg sm:text-xl font-bold tracking-tight text-white">
              {info.title}
            </h1>
            <p className="hidden sm:block truncate text-xs text-slate-400">{info.subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium ${
              isLiveApi
                ? "bg-emerald-500/10 border-emerald-400/30 text-emerald-300"
                : "bg-violet-500/12 border-violet-400/30 text-violet-200"
            }`}
            title={
              isLiveApi
                ? "Connected to live FastAPI + PostgreSQL backend"
                : "Running Interactive Preview Mode — connect VITE_API_URL for live FastAPI + PostgreSQL"
            }
          >
            {isLiveApi ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{isLiveApi ? "Live FastAPI" : "Preview Mode"}</span>
          </span>
          <span className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-cyan-400/25 bg-cyan-500/10 px-3 py-1 text-[11px] font-medium text-cyan-200">
            <ShieldCheck className="h-3.5 w-3.5" /> Secured RBAC
          </span>
        </div>
      </div>
    </header>
  );
};
