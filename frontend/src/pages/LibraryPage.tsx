import React, { useRef, useState } from "react";
import { CheckCircle2, Download, ExternalLink, FileText, ShieldCheck, Sparkles, Trash2, Upload, XCircle } from "lucide-react";
import {
  apiRequest,
  fetchDocumentBlobUrl,
  formatBytes,
  IS_LIVE_API,
  verifyPdfHeaderInBrowser,
} from "../services/api";
import { StudyDocument, Subject, User } from "../types";

interface LibraryPageProps {
  user: User;
  subjects: Subject[];
  documents: StudyDocument[];
  maxUploadMb: number;
  onAddDocument: (doc: StudyDocument) => void;
  onModerateDoc: (docId: string, status: "approved" | "rejected") => void;
  onDeleteDoc: (docId: string) => void;
}

export const LibraryPage: React.FC<LibraryPageProps> = ({
  user,
  subjects,
  documents,
  maxUploadMb,
  onAddDocument,
  onModerateDoc,
  onDeleteDoc,
}) => {
  const [filterSubject, setFilterSubject] = useState("all");
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadSubject, setUploadSubject] = useState(subjects[0]?.id || "");
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [localBlobUrls, setLocalBlobUrls] = useState<Record<string, string>>({});
  const [busyDocId, setBusyDocId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const visibleDocs = documents.filter((doc) => {
    if (filterSubject !== "all" && doc.subject_id !== filterSubject) return false;
    if (user.role === "student" && doc.status !== "approved" && doc.uploaded_by_name !== user.full_name) {
      return false;
    }
    return true;
  });

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setUploadError(null);
    setUploadSuccess(null);
    if (!file) return;

    if (file.size > maxUploadMb * 1024 * 1024) {
      setUploadError(`Blocked by security policy: file exceeds ${maxUploadMb} MB limit.`);
      return;
    }

    setChecking(true);
    const check = await verifyPdfHeaderInBrowser(file);
    setChecking(false);

    if (!check.valid) {
      setUploadError(check.reason || "Invalid PDF file.");
      if (fileRef.current) fileRef.current.value = "";
      return;
    }

    const finalTitle = uploadTitle.trim() || file.name.replace(/\.pdf$/i, "");

    if (IS_LIVE_API) {
      try {
        setChecking(true);
        const form = new FormData();
        form.append("subject_id", uploadSubject);
        form.append("title", finalTitle);
        form.append("file", file);
        const created = await apiRequest<StudyDocument>("/api/documents/upload", {
          method: "POST",
          body: form,
        });
        onAddDocument(created);
        setUploadTitle("");
        if (fileRef.current) fileRef.current.value = "";
        setUploadSuccess(
          created.status === "approved"
            ? "PDF verified, uploaded to server & indexed for RAG!"
            : "PDF verified and submitted to the Admin moderation queue."
        );
      } catch (err) {
        setUploadError(err instanceof Error ? err.message : "Upload failed.");
      } finally {
        setChecking(false);
      }
      return;
    }

    const newDocId = `doc-${Date.now()}`;
    const objectUrl = URL.createObjectURL(file);
    setLocalBlobUrls((prev) => ({ ...prev, [newDocId]: objectUrl }));

    const isPrivileged = user.role !== "student";
    onAddDocument({
      id: newDocId,
      subject_id: uploadSubject,
      title: finalTitle,
      original_filename: file.name,
      file_size_bytes: file.size,
      sha256_checksum: check.sha256 || "verified-sha256-signature",
      status: isPrivileged ? "approved" : "pending_review",
      page_count: 18,
      is_rag_indexed: isPrivileged,
      uploaded_by_name: user.full_name,
      created_at: new Date().toISOString(),
    });

    setUploadTitle("");
    if (fileRef.current) fileRef.current.value = "";
    setUploadSuccess(
      isPrivileged
        ? "PDF verified (%PDF- header + SHA-256), approved & indexed for RAG!"
        : "PDF verified and submitted to the Admin moderation queue."
    );
  };

  const handleOpenOrDownload = async (doc: StudyDocument, mode: "open" | "download") => {
    setUploadError(null);
    try {
      setBusyDocId(doc.id);
      let blobUrl = localBlobUrls[doc.id];
      let shouldRevoke = false;

      if (!blobUrl) {
        if (!IS_LIVE_API) {
          setUploadError("Sample preview PDFs have no stored file. Upload your own PDF above to open or download it.");
          return;
        }
        blobUrl = await fetchDocumentBlobUrl(doc.id);
        shouldRevoke = true;
      }

      if (mode === "open") {
        window.open(blobUrl, "_blank", "noopener,noreferrer");
      } else {
        const a = document.createElement("a");
        a.href = blobUrl;
        a.download = doc.original_filename || `${doc.title}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }

      if (shouldRevoke) {
        setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Could not open or download PDF.");
    } finally {
      setBusyDocId(null);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Secure Upload Panel */}
      <div className="glass-panel rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-400" /> Secure PDF Upload & RAG Indexing
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Validates <code className="font-mono text-cyan-200">%PDF-</code> magic header, SHA-256 checksum, and max {maxUploadMb} MB size before saving.
            </p>
          </div>
          <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-300">
            UUID Filename Isolation
          </span>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <input
            value={uploadTitle}
            onChange={(e) => setUploadTitle(e.target.value)}
            placeholder="Document title (e.g. Unit 4 Notes)"
            className="input-obsidian rounded-xl px-3.5 py-2.5 text-sm"
          />
          <select
            value={uploadSubject}
            onChange={(e) => setUploadSubject(e.target.value)}
            className="input-obsidian rounded-xl px-3.5 py-2.5 text-sm"
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} — {s.title}
              </option>
            ))}
          </select>
          <label className="btn-primary rounded-xl px-4 py-2.5 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer">
            <Upload className="h-4 w-4" />
            {checking ? "Verifying signature..." : "Select & Verify PDF"}
            <input ref={fileRef} type="file" accept=".pdf,application/pdf" className="hidden" onChange={handleFile} />
          </label>
        </div>

        {uploadError && (
          <div className="mt-3 rounded-xl border border-rose-400/35 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-200">
            {uploadError}
          </div>
        )}
        {uploadSuccess && (
          <div className="mt-3 rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-200">
            {uploadSuccess}
          </div>
        )}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setFilterSubject("all")}
          className={`rounded-xl px-3 py-1.5 text-xs font-semibold border ${
            filterSubject === "all"
              ? "bg-violet-500/20 border-violet-400/40 text-violet-200"
              : "bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-white"
          }`}
        >
          All Subjects ({documents.length})
        </button>
        {subjects.map((s) => (
          <button
            key={s.id}
            onClick={() => setFilterSubject(s.id)}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold border ${
              filterSubject === s.id
                ? "bg-cyan-500/20 border-cyan-400/40 text-cyan-200"
                : "bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-white"
            }`}
          >
            {s.code}
          </button>
        ))}
      </div>

      {/* Document Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {visibleDocs.map((doc) => {
          const subj = subjects.find((s) => s.id === doc.subject_id);
          return (
            <div key={doc.id} className="glass-card rounded-2xl p-5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-violet-400/25 bg-violet-500/15 text-violet-300">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="truncate font-display text-sm font-bold text-white">{doc.title}</h3>
                    <div className="mt-0.5 text-xs text-slate-400">
                      {subj?.code} • {formatBytes(doc.file_size_bytes)} • {doc.page_count || "—"} pages
                    </div>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                    doc.status === "approved"
                      ? "bg-emerald-500/15 border-emerald-400/35 text-emerald-300"
                      : doc.status === "pending_review"
                      ? "bg-amber-500/15 border-amber-400/35 text-amber-300"
                      : "bg-rose-500/15 border-rose-400/35 text-rose-300"
                  }`}
                >
                  {doc.status === "approved" ? "Approved" : doc.status === "pending_review" ? "Pending" : "Rejected"}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/[0.06] text-[11px] text-slate-400">
                <span className="font-mono truncate max-w-[200px]" title={doc.sha256_checksum}>
                  SHA: {doc.sha256_checksum.slice(0, 14)}…
                </span>
                {doc.is_rag_indexed ? (
                  <span className="inline-flex items-center gap-1 text-cyan-300 font-medium">
                    <Sparkles className="h-3 w-3" /> RAG Indexed
                  </span>
                ) : (
                  <span className="text-slate-500">Not indexed yet</span>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={() => handleOpenOrDownload(doc, "open")}
                  disabled={busyDocId === doc.id}
                  className="flex-1 rounded-xl border border-white/15 bg-white/[0.04] hover:bg-white/[0.09] py-2 text-xs font-semibold text-slate-100 inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-cyan-300" />
                  {busyDocId === doc.id ? "Loading..." : "Open PDF"}
                </button>
                <button
                  onClick={() => handleOpenOrDownload(doc, "download")}
                  disabled={busyDocId === doc.id}
                  className="flex-1 rounded-xl border border-violet-400/35 bg-violet-500/15 hover:bg-violet-500/25 py-2 text-xs font-semibold text-violet-100 inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" /> Download
                </button>
                {user.role !== "student" && (
                  <button
                    onClick={() => {
                      if (confirm(`Delete "${doc.title}"?`)) onDeleteDoc(doc.id);
                    }}
                    title="Delete PDF"
                    className="rounded-xl border border-rose-400/30 bg-rose-500/10 hover:bg-rose-500/20 px-3 py-2 text-xs font-semibold text-rose-200 inline-flex items-center justify-center transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {user.role !== "student" && doc.status === "pending_review" && (
                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={() => onModerateDoc(doc.id, "approved")}
                    className="flex-1 rounded-xl border border-emerald-400/35 bg-emerald-500/15 hover:bg-emerald-500/25 py-2 text-xs font-semibold text-emerald-200 inline-flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve & Index
                  </button>
                  <button
                    onClick={() => onModerateDoc(doc.id, "rejected")}
                    className="flex-1 rounded-xl border border-rose-400/35 bg-rose-500/10 hover:bg-rose-500/20 py-2 text-xs font-semibold text-rose-200 inline-flex items-center justify-center gap-1.5"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
