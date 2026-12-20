import React, { useState } from "react";
import { BookOpen, CheckCircle2, Circle, Clock, FolderCog, Pencil, Plus, Sparkles, Trash2, X } from "lucide-react";
import { Semester, StudyTopic, Subject, User } from "../types";

interface CoursesPageProps {
  user: User;
  semesters: Semester[];
  subjects: Subject[];
  topics: StudyTopic[];
  onToggleTopic: (topicId: string) => void;
  onAddSubject: (subj: Omit<Subject, "id" | "is_published">) => void;
  onUpdateSubject: (id: string, patch: Partial<Omit<Subject, "id">>) => void;
  onDeleteSubject: (id: string) => void;
  onAddSemester: (sem: { name: string; code: string }) => void;
  onUpdateSemester: (id: string, patch: { name: string; code: string }) => void;
  onAddTopic: (topic: Omit<StudyTopic, "id" | "completed" | "order_index">) => void;
  onUpdateTopic: (id: string, patch: Partial<Omit<StudyTopic, "id" | "subject_id">>) => void;
  onDeleteTopic: (id: string) => void;
}

export const CoursesPage: React.FC<CoursesPageProps> = ({
  user,
  semesters,
  subjects,
  topics,
  onToggleTopic,
  onAddSubject,
  onUpdateSubject,
  onDeleteSubject,
  onAddSemester,
  onUpdateSemester,
  onAddTopic,
  onUpdateTopic,
  onDeleteTopic,
}) => {
  const isSuperAdmin = user.role === "super_admin";
  const canEditTopics = user.role === "super_admin" || user.role === "admin";

  const [selectedSem, setSelectedSem] = useState<string>("all");
  const [activeSubjectId, setActiveSubjectId] = useState<string>(subjects[0]?.id || "");

  // Subject Add/Edit Modal
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [subjCode, setSubjCode] = useState("");
  const [subjTitle, setSubjTitle] = useState("");
  const [subjDesc, setSubjDesc] = useState("");
  const [subjSemId, setSubjSemId] = useState(semesters[0]?.id || "");
  const [subjCredits, setSubjCredits] = useState(4);
  const [subjColor, setSubjColor] = useState("#7c3aed");

  // Semester Manager Modal
  const [semModalOpen, setSemModalOpen] = useState(false);
  const [editingSemId, setEditingSemId] = useState<string | null>(null);
  const [semName, setSemName] = useState("");
  const [semCode, setSemCode] = useState("");

  // Topic Add/Edit Modal
  const [topicModalOpen, setTopicModalOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState<StudyTopic | null>(null);
  const [topicTitle, setTopicTitle] = useState("");
  const [topicSummary, setTopicSummary] = useState("");
  const [topicNotes, setTopicNotes] = useState("");
  const [topicMins, setTopicMins] = useState(30);

  const filteredSubjects =
    selectedSem === "all" ? subjects : subjects.filter((s) => s.semester_id === selectedSem);
  const activeSubject = filteredSubjects.find((s) => s.id === activeSubjectId) || filteredSubjects[0] || null;
  const activeTopics = topics.filter((t) => t.subject_id === activeSubject?.id);

  // Open Subject modal in Add or Edit mode
  const openAddSubject = () => {
    setEditingSubject(null);
    setSubjCode("");
    setSubjTitle("");
    setSubjDesc("");
    setSubjSemId(selectedSem !== "all" ? selectedSem : semesters[0]?.id || "");
    setSubjCredits(4);
    setSubjColor("#7c3aed");
    setSubjectModalOpen(true);
  };

  const openEditSubject = (subj: Subject, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setEditingSubject(subj);
    setSubjCode(subj.code);
    setSubjTitle(subj.title);
    setSubjDesc(subj.description || "");
    setSubjSemId(subj.semester_id);
    setSubjCredits(subj.credits);
    setSubjColor(subj.accent_color);
    setSubjectModalOpen(true);
  };

  const handleSaveSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjCode.trim() || !subjTitle.trim() || !subjSemId) return;

    const payload = {
      semester_id: subjSemId,
      code: subjCode.toUpperCase().trim(),
      title: subjTitle.trim(),
      description: subjDesc.trim() || "Updated by Super Admin.",
      credits: Math.max(1, Math.min(12, Number(subjCredits) || 4)),
      accent_color: subjColor,
    };

    if (editingSubject) {
      onUpdateSubject(editingSubject.id, payload);
    } else {
      onAddSubject(payload);
    }
    setSubjectModalOpen(false);
  };

  const handleDeleteSubject = () => {
    if (!editingSubject) return;
    if (confirm(`Delete course "${editingSubject.title}" and its topics?`)) {
      onDeleteSubject(editingSubject.id);
      setSubjectModalOpen(false);
    }
  };

  // Semester editing handlers
  const openSemManager = () => {
    setEditingSemId(null);
    setSemName("");
    setSemCode("");
    setSemModalOpen(true);
  };

  const startEditSemester = (sem: Semester) => {
    setEditingSemId(sem.id);
    setSemName(sem.name);
    setSemCode(sem.code);
  };

  const handleSaveSemester = (e: React.FormEvent) => {
    e.preventDefault();
    if (!semName.trim() || !semCode.trim()) return;
    if (editingSemId) {
      onUpdateSemester(editingSemId, { name: semName.trim(), code: semCode.toUpperCase().trim() });
    } else {
      onAddSemester({ name: semName.trim(), code: semCode.toUpperCase().trim() });
    }
    setEditingSemId(null);
    setSemName("");
    setSemCode("");
  };

  // Topic Add/Edit handlers
  const openAddTopic = () => {
    setEditingTopic(null);
    setTopicTitle("");
    setTopicSummary("");
    setTopicNotes("");
    setTopicMins(30);
    setTopicModalOpen(true);
  };

  const openEditTopic = (topic: StudyTopic) => {
    setEditingTopic(topic);
    setTopicTitle(topic.title);
    setTopicSummary(topic.summary || "");
    setTopicNotes(topic.markdown_notes || "");
    setTopicMins(topic.estimated_mins);
    setTopicModalOpen(true);
  };

  const handleSaveTopic = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSubject || !topicTitle.trim()) return;
    if (editingTopic) {
      onUpdateTopic(editingTopic.id, {
        title: topicTitle.trim(),
        summary: topicSummary.trim(),
        markdown_notes: topicNotes.trim(),
        estimated_mins: Math.max(5, Number(topicMins) || 30),
      });
    } else {
      onAddTopic({
        subject_id: activeSubject.id,
        title: topicTitle.trim(),
        summary: topicSummary.trim(),
        markdown_notes: topicNotes.trim(),
        estimated_mins: Math.max(5, Number(topicMins) || 30),
      });
    }
    setTopicModalOpen(false);
  };

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Semester Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setSelectedSem("all")}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-all border ${
              selectedSem === "all"
                ? "bg-violet-500/20 border-violet-400/40 text-violet-200"
                : "bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-white"
            }`}
          >
            All Semesters
          </button>
          {semesters.map((sem) => (
            <button
              key={sem.id}
              onClick={() => setSelectedSem(sem.id)}
              title={sem.name}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-all border ${
                selectedSem === sem.id
                  ? "bg-cyan-500/20 border-cyan-400/40 text-cyan-200"
                  : "bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-white"
              }`}
            >
              {sem.code}
            </button>
          ))}
        </div>

        {isSuperAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={openSemManager}
              className="rounded-xl border border-white/15 bg-white/[0.05] hover:bg-white/[0.09] px-3.5 py-2 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 transition-colors"
            >
              <FolderCog className="h-3.5 w-3.5 text-cyan-300" /> Edit Semesters
            </button>
            <button
              onClick={openAddSubject}
              className="btn-primary rounded-xl px-4 py-2 text-xs font-semibold inline-flex items-center gap-2"
            >
              <Plus className="h-4 w-4" /> Add Course
            </button>
          </div>
        )}
      </div>

      {/* Layout: Subject Cards + Active Topic Drawer */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-3">
          {filteredSubjects.length === 0 ? (
            <div className="glass-card rounded-2xl p-8 text-center text-sm text-slate-400">
              No courses in this semester yet. {isSuperAdmin ? 'Click "+ Add Course" to create one.' : ""}
            </div>
          ) : (
            filteredSubjects.map((subj) => {
              const subTopics = topics.filter((t) => t.subject_id === subj.id);
              const done = subTopics.filter((t) => t.completed).length;
              const pct = subTopics.length ? Math.round((done / subTopics.length) * 100) : 0;
              const isSelected = activeSubject?.id === subj.id;
              return (
                <div
                  key={subj.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setActiveSubjectId(subj.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") setActiveSubjectId(subj.id);
                  }}
                  className={`w-full text-left glass-card rounded-2xl p-5 cursor-pointer group ${
                    isSelected ? "border-violet-400/50 bg-violet-500/[0.07]" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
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
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-400">{subj.credits} Credits</span>
                      {isSuperAdmin && (
                        <button
                          type="button"
                          onClick={(e) => openEditSubject(subj, e)}
                          title="Rename / edit course"
                          aria-label={`Edit ${subj.title}`}
                          className="rounded-lg border border-white/10 bg-white/[0.04] hover:bg-violet-500/20 hover:border-violet-400/40 p-1.5 text-slate-300 hover:text-violet-200 transition-colors"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <h3 className="mt-3 font-display text-base font-bold text-white">{subj.title}</h3>
                  <p className="mt-1 text-xs text-slate-400 line-clamp-2">{subj.description}</p>
                  <div className="mt-4 flex items-center gap-3">
                    <div className="flex-1 h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${pct}%`, backgroundColor: subj.accent_color }}
                      />
                    </div>
                    <span className="font-mono text-[11px] text-slate-300">
                      {done}/{subTopics.length}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="lg:col-span-7">
          {activeSubject ? (
            <div className="glass-panel rounded-3xl p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-white/[0.07]">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-xs font-mono text-cyan-300">
                    <BookOpen className="h-3.5 w-3.5" /> {activeSubject.code}
                  </div>
                  <h2 className="mt-1 font-display text-xl sm:text-2xl font-bold text-white">
                    {activeSubject.title}
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-slate-400">{activeSubject.description}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {isSuperAdmin && (
                    <button
                      onClick={() => openEditSubject(activeSubject)}
                      className="rounded-xl border border-violet-400/35 bg-violet-500/15 hover:bg-violet-500/25 px-3 py-2 text-xs font-semibold text-violet-200 inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit Course
                    </button>
                  )}
                  {canEditTopics && (
                    <button
                      onClick={openAddTopic}
                      className="rounded-xl border border-cyan-400/35 bg-cyan-500/15 hover:bg-cyan-500/25 px-3 py-2 text-xs font-semibold text-cyan-200 inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Topic
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-5 space-y-3">
                {activeTopics.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-sm text-slate-400">
                    No study topics yet for this course. {canEditTopics ? 'Click "+ Add Topic" to add one.' : ""}
                  </div>
                ) : (
                  activeTopics.map((topic) => (
                    <div
                      key={topic.id}
                      className={`rounded-2xl border p-4 transition-all ${
                        topic.completed
                          ? "border-emerald-400/25 bg-emerald-500/[0.05]"
                          : "border-white/[0.07] bg-white/[0.025] hover:border-white/15"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <button
                          onClick={() => onToggleTopic(topic.id)}
                          className="mt-0.5 shrink-0 text-slate-400 hover:text-emerald-300 transition-colors"
                          aria-label="Toggle topic completion"
                        >
                          {topic.completed ? (
                            <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                          ) : (
                            <Circle className="h-5 w-5" />
                          )}
                        </button>
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h4
                              className={`text-sm font-semibold ${
                                topic.completed ? "text-emerald-100 line-through decoration-emerald-400/50" : "text-white"
                              }`}
                            >
                              {topic.title}
                            </h4>
                            <div className="flex items-center gap-2">
                              <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                                <Clock className="h-3 w-3" /> {topic.estimated_mins} min
                              </span>
                              {canEditTopics && (
                                <button
                                  onClick={() => openEditTopic(topic)}
                                  title="Edit topic"
                                  className="rounded-lg border border-white/10 bg-white/[0.04] hover:bg-cyan-500/20 p-1 text-slate-400 hover:text-cyan-200"
                                >
                                  <Pencil className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          </div>
                          {topic.summary && <p className="mt-1 text-xs text-slate-400">{topic.summary}</p>}
                          {topic.markdown_notes && (
                            <div className="mt-2.5 rounded-xl bg-black/35 border border-white/[0.06] px-3 py-2 text-xs text-slate-300 flex items-start gap-2">
                              <Sparkles className="h-3.5 w-3.5 text-violet-300 shrink-0 mt-0.5" />
                              <span>{topic.markdown_notes}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Add / Edit Course Modal (Super Admin Only) */}
      {subjectModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="glass-panel w-full max-w-md rounded-3xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-bold text-white">
                {editingSubject ? "Edit Course Details" : "Add New Course"}
              </h3>
              <button onClick={() => setSubjectModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveSubject} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Course Name</label>
                <input
                  required
                  value={subjTitle}
                  onChange={(e) => setSubjTitle(e.target.value)}
                  placeholder="e.g. Computer Networks"
                  className="input-obsidian w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Code</label>
                  <input
                    required
                    value={subjCode}
                    onChange={(e) => setSubjCode(e.target.value)}
                    placeholder="CS305"
                    className="input-obsidian w-full rounded-xl px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Credits</label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={subjCredits}
                    onChange={(e) => setSubjCredits(Number(e.target.value))}
                    className="input-obsidian w-full rounded-xl px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Color</label>
                  <input
                    type="color"
                    value={subjColor}
                    onChange={(e) => setSubjColor(e.target.value)}
                    className="h-[38px] w-full rounded-xl bg-transparent border border-white/10 cursor-pointer"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Semester</label>
                <select
                  value={subjSemId}
                  onChange={(e) => setSubjSemId(e.target.value)}
                  className="input-obsidian w-full rounded-xl px-3.5 py-2 text-sm"
                >
                  {semesters.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={subjDesc}
                  onChange={(e) => setSubjDesc(e.target.value)}
                  placeholder="Key topics covered in this course..."
                  className="input-obsidian w-full rounded-xl px-3.5 py-2 text-sm"
                />
              </div>
              <div className="flex items-center gap-2 pt-1">
                {editingSubject && (
                  <button
                    type="button"
                    onClick={handleDeleteSubject}
                    className="rounded-xl border border-rose-400/35 bg-rose-500/10 hover:bg-rose-500/20 px-3.5 py-2.5 text-xs font-semibold text-rose-200 inline-flex items-center gap-1.5"
                  >
                    <Trash2 className="h-4 w-4" /> Delete
                  </button>
                )}
                <button type="submit" className="btn-primary flex-1 rounded-xl py-2.5 text-sm font-semibold">
                  {editingSubject ? "Save Changes" : "Create Course"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manage / Rename Semesters Modal (Super Admin Only) */}
      {semModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="glass-panel w-full max-w-lg rounded-3xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">Manage Semesters</h3>
              <button onClick={() => setSemModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {semesters.map((sem) => (
                <div
                  key={sem.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="font-mono text-[11px] text-cyan-300">{sem.code}</div>
                    <div className="truncate text-sm font-medium text-white">{sem.name}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => startEditSemester(sem)}
                    className="shrink-0 rounded-lg border border-white/10 bg-white/[0.05] hover:bg-violet-500/20 px-2.5 py-1.5 text-xs text-slate-200 inline-flex items-center gap-1"
                  >
                    <Pencil className="h-3 w-3" /> Rename
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleSaveSemester} className="space-y-3 pt-4 border-t border-white/[0.08]">
              <div className="text-xs font-semibold text-violet-300">
                {editingSemId ? "Rename Selected Semester" : "Add New Semester"}
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <input
                  required
                  value={semCode}
                  onChange={(e) => setSemCode(e.target.value)}
                  placeholder="SEM-04"
                  className="input-obsidian rounded-xl px-3 py-2 text-xs font-mono"
                />
                <input
                  required
                  value={semName}
                  onChange={(e) => setSemName(e.target.value)}
                  placeholder="Semester 4 — Specialization"
                  className="input-obsidian col-span-2 rounded-xl px-3 py-2 text-xs"
                />
              </div>
              <div className="flex gap-2">
                {editingSemId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSemId(null);
                      setSemCode("");
                      setSemName("");
                    }}
                    className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-300"
                  >
                    Cancel
                  </button>
                )}
                <button type="submit" className="btn-primary flex-1 rounded-xl py-2 text-xs font-semibold">
                  {editingSemId ? "Save Semester Name" : "Add Semester"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Study Topic Modal */}
      {topicModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="glass-panel w-full max-w-md rounded-3xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-bold text-white">
                {editingTopic ? "Edit Study Topic" : "Add Study Topic"}
              </h3>
              <button onClick={() => setTopicModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveTopic} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Topic Title</label>
                <input
                  required
                  value={topicTitle}
                  onChange={(e) => setTopicTitle(e.target.value)}
                  placeholder="e.g. OSI Model & TCP Handshake"
                  className="input-obsidian w-full rounded-xl px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Summary</label>
                <input
                  value={topicSummary}
                  onChange={(e) => setTopicSummary(e.target.value)}
                  placeholder="Quick overview of what to master..."
                  className="input-obsidian w-full rounded-xl px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Quick Study Notes</label>
                <textarea
                  rows={2}
                  value={topicNotes}
                  onChange={(e) => setTopicNotes(e.target.value)}
                  placeholder="Key formula, mnemonic, or exam tip..."
                  className="input-obsidian w-full rounded-xl px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Estimated Time (mins)</label>
                <input
                  type="number"
                  min={5}
                  max={300}
                  value={topicMins}
                  onChange={(e) => setTopicMins(Number(e.target.value))}
                  className="input-obsidian w-full rounded-xl px-3.5 py-2 text-sm font-mono"
                />
              </div>
              <div className="flex items-center gap-2 pt-1">
                {editingTopic && (
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteTopic(editingTopic.id);
                      setTopicModalOpen(false);
                    }}
                    className="rounded-xl border border-rose-400/35 bg-rose-500/10 hover:bg-rose-500/20 px-3.5 py-2.5 text-xs font-semibold text-rose-200 inline-flex items-center gap-1.5"
                  >
                    <Trash2 className="h-4 w-4" /> Delete
                  </button>
                )}
                <button type="submit" className="btn-primary flex-1 rounded-xl py-2.5 text-sm font-semibold">
                  {editingTopic ? "Save Topic" : "Add Topic"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
