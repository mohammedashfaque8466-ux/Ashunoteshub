import React, { useEffect, useState } from "react";

interface SplashScreenProps {
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const [progress, setProgress] = useState(12);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const t1 = setTimeout(() => setProgress(58), 260);
    const t2 = setTimeout(() => setProgress(100), 820);
    const t3 = setTimeout(() => setFading(true), 1280);
    const t4 = setTimeout(() => onComplete(), 1620);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [onComplete]);

  return (
    <div
      className={`aurora-bg fixed inset-0 z-50 flex flex-col items-center justify-center px-6 transition-opacity duration-350 ${
        fading ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      <div className="dot-grid absolute inset-0 pointer-events-none opacity-70" />
      <div className="pointer-events-none absolute h-72 w-72 rounded-full bg-red-600/25 blur-[110px] animate-pulse-glow" />

      <div className="relative z-10 flex flex-col items-center text-center max-w-sm w-full animate-fade-in-up">
        <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-[#0d0305] border border-red-500/45 shadow-[0_0_40px_-6px_rgba(239,68,68,0.85)] animate-float-slow">
          <svg viewBox="0 0 40 40" className="h-11 w-11" fill="none">
            <defs>
              <linearGradient id="splashGrad" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#fecaca" />
                <stop offset="50%" stopColor="#ef4444" />
                <stop offset="100%" stopColor="#be123c" />
              </linearGradient>
            </defs>
            <path
              d="M20 5L34 33H27.4L24.5 26.8H15.5L12.6 33H6L20 5ZM20 14.5L17.6 21.2H22.4L20 14.5Z"
              fill="url(#splashGrad)"
            />
          </svg>
        </div>

        <h1 className="mt-6 font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
          Ashu<span className="text-gradient">Study</span> Hub
        </h1>

        <p className="mt-2 font-mono text-[11px] tracking-widest text-red-300/80 uppercase">
          {progress < 50
            ? "Initializing secure session..."
            : progress < 100
            ? "Loading study workspace..."
            : "Access ready"}
        </p>

        <div className="mt-6 h-1.5 w-full rounded-full bg-red-950/70 border border-red-500/20 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-red-700 via-red-500 to-rose-400 transition-all duration-500 ease-out shadow-[0_0_16px_rgba(239,68,68,0.9)]"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
};
