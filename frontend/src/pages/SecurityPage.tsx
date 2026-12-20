import React, { useState } from "react";
import { Check, Copy, Database, Download, Lock, ShieldAlert, ShieldCheck } from "lucide-react";
import { AuditLog, SecuritySettings } from "../types";

interface SecurityPageProps {
  settings: SecuritySettings;
  auditLogs: AuditLog[];
  onUpdateSettings: (patch: Partial<SecuritySettings>) => void;
  onLogBackup: () => void;
}

export const SecurityPage: React.FC<SecurityPageProps> = ({
  settings,
  auditLogs,
  onUpdateSettings,
  onLogBackup,
}) => {
  const [copied, setCopied] = useState(false);
  const pgDumpCmd = 'pg_dump "$DATABASE_URL" -Fc -f ashustudy_hub_backup.dump';

  const copyCommand = async () => {
    try {
      await navigator.clipboard.writeText(pgDumpCmd);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const downloadSnapshot = () => {
    const payload = JSON.stringify(
      {
        platform: "Ashustudy Hub",
        exported_at: new Date().toISOString(),
        security_settings: settings,
        audit_log_count: auditLogs.length,
        recent_audit_events: auditLogs.slice(0, 20),
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ashustudy-security-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onLogBackup();
  };

  const toggles: Array<{
    key: keyof SecuritySettings;
    title: string;
    desc: string;
  }> = [
    { key: "require_admin_approval", title: "Require Admin Approval", desc: "New accounts stay pending until approved." },
    { key: "allow_registration", title: "Allow Self-Registration", desc: "Toggle whether students can submit access requests." },
    { key: "allow_student_uploads", title: "Allow Student PDF Uploads", desc: "Uploads still require moderator review before RAG." },
    { key: "ai_tutor_enabled", title: "Enable AI Tutor (Ollama + RAG)", desc: "Pause or resume AI access globally." },
    { key: "maintenance_mode", title: "Maintenance Mode", desc: "Temporarily restrict login to Super Admin only." },
  ];

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Top Security Posture Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        {[
          { label: "Password Security", value: "bcrypt (12 rounds)", icon: Lock, tone: "text-violet-300" },
          { label: "API Hardening", value: "CSP • HSTS • Rate Limit", icon: ShieldCheck, tone: "text-emerald-300" },
          { label: "DB Protection", value: "Parameterized ORM + Backup", icon: Database, tone: "text-cyan-300" },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="glass-card rounded-2xl p-4 flex items-center gap-3.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/[0.05] border border-white/10">
                <Icon className={`h-5 w-5 ${item.tone}`} />
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-wider text-slate-400">{item.label}</div>
                <div className="text-sm font-bold text-white mt-0.5">{item.value}</div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Policy Toggles */}
        <div className="lg:col-span-6 glass-panel rounded-3xl p-6 space-y-5">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-violet-300" />
            <h2 className="font-display text-lg font-bold text-white">Super Admin Policies</h2>
          </div>

          <div className="space-y-3">
            {toggles.map((t) => {
              const active = Boolean(settings[t.key]);
              return (
                <div
                  key={t.key}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.025] px-4 py-3.5"
                >
                  <div>
                    <div className="text-sm font-semibold text-white">{t.title}</div>
                    <div className="text-xs text-slate-400 mt-0.5">{t.desc}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ [t.key]: !active })}
                    className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                      active ? "bg-emerald-500" : "bg-slate-700"
                    }`}
                    aria-label={`Toggle ${t.title}`}
                  >
                    <span
                      className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                        active ? "left-[22px]" : "left-0.5"
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">Max Login Attempts</label>
              <input
                type="number"
                min={3}
                max={20}
                value={settings.max_login_attempts}
                onChange={(e) => onUpdateSettings({ max_login_attempts: Number(e.target.value) })}
                className="input-obsidian w-full rounded-xl px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">Session Timeout (mins)</label>
              <input
                type="number"
                min={10}
                max={1440}
                value={settings.session_timeout_mins}
                onChange={(e) => onUpdateSettings({ session_timeout_mins: Number(e.target.value) })}
                className="input-obsidian w-full rounded-xl px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">Lockout Duration (mins)</label>
              <input
                type="number"
                min={1}
                max={180}
                value={settings.lockout_minutes}
                onChange={(e) => onUpdateSettings({ lockout_minutes: Number(e.target.value) })}
                className="input-obsidian w-full rounded-xl px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">Max PDF Upload (MB)</label>
              <input
                type="number"
                min={1}
                max={100}
                value={settings.max_upload_size_mb}
                onChange={(e) => onUpdateSettings({ max_upload_size_mb: Number(e.target.value) })}
                className="input-obsidian w-full rounded-xl px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>
        </div>

        {/* Backups + Live Audit Stream */}
        <div className="lg:col-span-6 space-y-5">
          <div className="glass-panel rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Database className="h-5 w-5 text-cyan-300" />
                <h2 className="font-display text-lg font-bold text-white">PostgreSQL Backups</h2>
              </div>
              <button
                onClick={downloadSnapshot}
                className="btn-primary rounded-xl px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Download className="h-3.5 w-3.5" /> Export Snapshot
              </button>
            </div>
            <p className="text-xs text-slate-400">
              For full encrypted binary backups of your PostgreSQL database, run this command safely on your backend host:
            </p>
            <div className="flex items-center justify-between gap-2 rounded-xl bg-black/50 border border-white/10 px-3.5 py-2.5">
              <code className="font-mono text-[11px] text-emerald-300 overflow-x-auto">{pgDumpCmd}</code>
              <button onClick={copyCommand} className="text-slate-400 hover:text-white shrink-0" aria-label="Copy backup command">
                {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="glass-panel rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">Immutable Audit Logs</h2>
              <span className="text-[11px] font-mono text-slate-400">{auditLogs.length} events</span>
            </div>
            <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
              {auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-xl border border-white/[0.06] bg-white/[0.025] px-3.5 py-3 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-semibold text-white truncate">{log.action}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                      {log.actor_email || "system"} • IP: {log.ip_address || "local"}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                      log.severity === "critical"
                        ? "border-rose-400/35 bg-rose-500/15 text-rose-300"
                        : log.severity === "warning"
                        ? "border-amber-400/35 bg-amber-500/15 text-amber-300"
                        : "border-cyan-400/35 bg-cyan-500/10 text-cyan-300"
                    }`}
                  >
                    {log.severity}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
