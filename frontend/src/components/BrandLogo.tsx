import React from "react";

interface BrandLogoProps {
  compact?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false }) => {
  return (
    <div className="flex items-center gap-3 select-none">
      <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-[#0d1020] border border-violet-400/30 shadow-[0_0_24px_-6px_rgba(124,58,237,0.75)]">
        <svg viewBox="0 0 40 40" className="h-6 w-6" fill="none">
          <defs>
            <linearGradient id="ashuGrad" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#a78bfa" />
              <stop offset="52%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#34d399" />
            </linearGradient>
          </defs>
          <path
            d="M20 5L34 33H27.4L24.5 26.8H15.5L12.6 33H6L20 5ZM20 14.5L17.6 21.2H22.4L20 14.5Z"
            fill="url(#ashuGrad)"
          />
        </svg>
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className="font-display text-[17px] font-bold tracking-tight text-white">
            Ashu<span className="text-gradient">study</span> Hub
          </div>
          <div className="text-[11px] font-medium tracking-wider text-slate-400 uppercase">
            AI Study OS
          </div>
        </div>
      )}
    </div>
  );
};
