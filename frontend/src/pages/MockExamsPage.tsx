import React, { useEffect, useState } from "react";
import { Award, CheckCircle2, ClipboardCheck, Clock, RotateCcw, XCircle } from "lucide-react";
import { apiRequest, IS_LIVE_API } from "../services/api";
import { ExamResult, MockExam, Subject } from "../types";

interface MockExamsPageProps {
  exams: MockExam[];
  subjects: Subject[];
}

export const MockExamsPage: React.FC<MockExamsPageProps> = ({ exams, subjects }) => {
  const [activeExam, setActiveExam] = useState<MockExam | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [result, setResult] = useState<ExamResult | null>(null);

  useEffect(() => {
    if (!activeExam || result || secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [activeExam, result, secondsLeft]);

  const startExam = (exam: MockExam) => {
    setActiveExam(exam);
    setAnswers({});
    setResult(null);
    setSecondsLeft(exam.duration_minutes * 60);
  };

  const submitExam = async () => {
    if (!activeExam) return;
    if (IS_LIVE_API) {
      try {
        const elapsed = activeExam.duration_minutes * 60 - secondsLeft;
        const res = await apiRequest<ExamResult>(`/api/exams/${activeExam.id}/submit`, {
          method: "POST",
          body: JSON.stringify({ answers, duration_seconds: Math.max(0, elapsed) }),
        });
        setResult(res);
      } catch (err) {
        alert(err instanceof Error ? err.message : "Failed to submit exam.");
      }
      return;
    }
    let score = 0;
    const feedback = activeExam.questions.map((q) => {
      const selected = answers[q.id];
      const correct = q._correct_index ?? 0;
      const isCorrect = selected === correct;
      if (isCorrect) score += 1;
      return {
        question_id: q.id,
        correct_index: correct,
        selected_index: selected,
        is_correct: isCorrect,
        explanation: q._explanation || "Reviewed and graded.",
      };
    });
    const total = activeExam.questions.length;
    const pct = Math.round((score / total) * 100);
    setResult({
      attempt_id: `att-${Date.now()}`,
      exam_id: activeExam.id,
      score,
      total_questions: total,
      percentage: pct,
      passed: pct >= activeExam.pass_percentage,
      feedback,
    });
  };

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  if (!activeExam) {
    return (
      <div className="space-y-5 animate-fade-in-up">
        <div className="grid gap-5 md:grid-cols-2">
          {exams.map((exam) => {
            const subj = subjects.find((s) => s.id === exam.subject_id);
            return (
              <div key={exam.id} className="glass-card rounded-3xl p-6 flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-semibold rounded-md border border-violet-400/30 bg-violet-500/15 px-2.5 py-0.5 text-violet-200">
                    {subj?.code || "EXAM"}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                    <Clock className="h-3.5 w-3.5 text-cyan-300" /> {exam.duration_minutes} mins
                  </span>
                </div>
                <div>
                  <h3 className="font-display text-xl font-bold text-white">{exam.title}</h3>
                  <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">{exam.description}</p>
                </div>
                <div className="mt-auto flex items-center justify-between pt-4 border-t border-white/[0.07]">
                  <span className="text-xs text-slate-400">
                    {exam.question_count} Questions • Pass: {exam.pass_percentage}%
                  </span>
                  <button
                    onClick={() => startExam(exam)}
                    className="btn-primary rounded-xl px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <ClipboardCheck className="h-3.5 w-3.5" /> Start Exam
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-3xl mx-auto animate-fade-in-up">
      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-white">{activeExam.title}</h2>
          <p className="text-xs text-slate-400">
            Answered {Object.keys(answers).length} / {activeExam.questions.length}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {!result && (
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-3 py-1.5 font-mono text-sm font-bold text-cyan-200">
              <Clock className="h-4 w-4" /> {formatTimer(secondsLeft)}
            </span>
          )}
          <button
            onClick={() => setActiveExam(null)}
            className="rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 px-3 py-1.5 text-xs text-slate-300"
          >
            Back
          </button>
        </div>
      </div>

      {result && (
        <div
          className={`glass-panel rounded-3xl p-6 border ${
            result.passed ? "border-emerald-400/40 bg-emerald-500/[0.08]" : "border-rose-400/40 bg-rose-500/[0.08]"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div
                className={`flex h-14 w-14 items-center justify-center rounded-2xl border ${
                  result.passed
                    ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-300"
                    : "border-rose-400/40 bg-rose-500/20 text-rose-300"
                }`}
              >
                <Award className="h-7 w-7" />
              </div>
              <div>
                <div className="font-display text-2xl font-bold text-white">
                  {result.score} / {result.total_questions} ({result.percentage}%)
                </div>
                <div className="text-xs font-medium text-slate-300 mt-0.5">
                  {result.passed ? "Passed! Outstanding performance." : "Keep revising — check explanations below."}
                </div>
              </div>
            </div>
            <button
              onClick={() => startExam(activeExam)}
              className="rounded-xl border border-white/15 bg-white/10 hover:bg-white/15 px-4 py-2 text-xs font-semibold text-white inline-flex items-center gap-1.5"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Retake
            </button>
          </div>
        </div>
      )}

      <div className="space-y-4">
        {activeExam.questions.map((q, idx) => {
          const fb = result?.feedback.find((f) => f.question_id === q.id);
          return (
            <div key={q.id} className="glass-panel rounded-2xl p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-sm sm:text-base font-semibold text-white">
                  <span className="font-mono text-violet-300 mr-2">Q{idx + 1}.</span>
                  {q.prompt}
                </h3>
                <span className="shrink-0 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] uppercase text-slate-400">
                  {q.difficulty}
                </span>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {q.options.map((opt, optIdx) => {
                  const selected = answers[q.id] === optIdx;
                  let style = "border-white/10 bg-white/[0.03] text-slate-300 hover:border-violet-400/40";
                  if (fb) {
                    if (optIdx === fb.correct_index) {
                      style = "border-emerald-400/50 bg-emerald-500/15 text-emerald-100";
                    } else if (selected && !fb.is_correct) {
                      style = "border-rose-400/50 bg-rose-500/15 text-rose-100";
                    }
                  } else if (selected) {
                    style = "border-violet-400/60 bg-violet-500/20 text-white";
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={Boolean(result)}
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                      className={`rounded-xl border px-4 py-3 text-left text-xs sm:text-sm transition-all flex items-center justify-between gap-2 ${style}`}
                    >
                      <span>{opt}</span>
                      {fb && optIdx === fb.correct_index && <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />}
                      {fb && selected && !fb.is_correct && <XCircle className="h-4 w-4 text-rose-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              {fb?.explanation && (
                <div className="rounded-xl border border-cyan-400/20 bg-cyan-500/[0.06] px-3.5 py-2.5 text-xs text-cyan-100">
                  <strong>Explanation:</strong> {fb.explanation}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {!result && (
        <div className="flex justify-end">
          <button
            onClick={submitExam}
            className="btn-primary rounded-xl px-6 py-3 text-sm font-semibold"
          >
            Submit & Grade Mock Exam
          </button>
        </div>
      )}
    </div>
  );
};
