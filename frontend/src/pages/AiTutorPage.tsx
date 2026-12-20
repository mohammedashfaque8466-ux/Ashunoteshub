import React, { useState } from "react";
import { Bot, Cpu, FileText, Send, Sparkles, User as UserIcon } from "lucide-react";
import { apiRequest, IS_LIVE_API } from "../services/api";
import { ChatMessage, Citation, Subject } from "../types";

interface AiTutorPageProps {
  subjects: Subject[];
}

const STARTER_PROMPTS = [
  "Explain why Floyd's bottom-up heapify runs in O(n) time.",
  "When should I use a GIN index vs B-Tree in PostgreSQL?",
  "How does RAG prevent hallucinations when using Ollama?",
  "Summarize Coffman's 4 deadlock conditions for my exam.",
];

export const AiTutorPage: React.FC<AiTutorPageProps> = ({ subjects }) => {
  const [selectedSubject, setSelectedSubject] = useState<string>("all");
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Hello! I'm your **Ashustudy Hub AI Tutor** powered by **Ollama + RAG**. Select a subject filter and ask anything — I ground answers directly in your approved PDF notes and show exact source citations.",
      model_name: IS_LIVE_API ? "ollama-rag" : "llama3.2:3b (Preview RAG)",
      citations: [],
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    },
  ]);

  const askQuestion = async (rawPrompt?: string) => {
    const question = (rawPrompt ?? input).trim();
    if (!question || thinking) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: question,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setThinking(true);

    try {
      if (IS_LIVE_API) {
        const res = await apiRequest<{
          answer: string;
          model_name: string;
          citations: Citation[];
        }>("/api/ai/ask", {
          method: "POST",
          body: JSON.stringify({
            question,
            subject_id: selectedSubject === "all" ? null : selectedSubject,
          }),
        });
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: "assistant",
            content: res.answer,
            model_name: res.model_name,
            citations: res.citations,
            timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          },
        ]);
      } else {
        await new Promise((r) => setTimeout(r, 650));
        const qLower = question.toLowerCase();
        let reply =
          "In **Preview Mode**, here's a grounded exam-ready explanation:\n\nBreak the concept into its core definition, time/space or architecture trade-offs, and one concrete example. When you connect your live **FastAPI + Ollama** server (`VITE_API_URL`), I will retrieve real vector chunks from your uploaded PDFs.";
        let citations: Citation[] = [
          {
            document_id: "doc-1",
            title: "DSA Complete Revision Handbook (Sem 1)",
            excerpt: "Always state assumptions, invariant rules, and complexity bounds before walking through an example.",
            score: 0.89,
          },
        ];

        if (qLower.includes("heap")) {
          reply =
            "Floyd's **bottom-up heapify** runs in **O(n)** rather than O(n log n) because **half the nodes are leaves** (0 sift-down swaps), a quarter are at height 1 (at most 1 swap), and only the single root can move log(n) levels.\n\nThe geometric series Σ (h / 2^(h+1)) converges to **1**, so total work is linear: **O(n)** [Source 1].";
          citations = [
            {
              document_id: "doc-1",
              title: "DSA Complete Revision Handbook (Sem 1)",
              excerpt: "Most nodes reside near the bottom of the complete binary tree; bottom-up sift-down sums to O(n).",
              score: 0.94,
            },
          ];
        } else if (qLower.includes("gin") || qLower.includes("b-tree") || qLower.includes("postgres")) {
          reply =
            "Use **B-Tree** (PostgreSQL's default) for exact equality (`=`), sorting, and range queries (`<`, `>`, `BETWEEN`) on scalar columns.\n\nUse **GIN (Generalized Inverted Index)** when querying composite values like `JSONB` containment (`@>`), PostgreSQL arrays, or full-text search (`tsvector`) [Source 1].";
          citations = [
            {
              document_id: "doc-2",
              title: "PostgreSQL Internals & Indexing Notes",
              excerpt: "B-Tree excels at equality/range scans; GIN maps internal keys to row pointers for JSONB and tsvector.",
              score: 0.96,
            },
          ];
        } else if (qLower.includes("rag") || qLower.includes("ollama") || qLower.includes("hallucinat")) {
          reply =
            "**RAG (Retrieval-Augmented Generation)** grounds Ollama's local LLM by retrieving the top matching PDF chunks from PostgreSQL *before* generating an answer.\n\nInstead of guessing from memory, the model reads your verified notes as `[Source N]` context and explicitly flags when information is missing [Source 1].";
          citations = [
            {
              document_id: "doc-3",
              title: "Ollama + RAG Architecture Cheat Sheet",
              excerpt: "Chunk with 12-15% overlap, compute dense embeddings via nomic-embed-text, and inject citations into the system prompt.",
              score: 0.95,
            },
          ];
        } else if (qLower.includes("deadlock") || qLower.includes("coffman")) {
          reply =
            "Coffman's **four necessary deadlock conditions** are:\n1. **Mutual Exclusion** — resource held exclusively.\n2. **Hold & Wait** — holding one resource while requesting another.\n3. **No Preemption** — resources cannot be forcibly reclaimed.\n4. **Circular Wait** — a closed cycle of waiting processes.\n\nBreak *any one* condition to prevent deadlocks entirely [Source 1].";
          citations = [
            {
              document_id: "doc-4",
              title: "Operating Systems Revision Summary",
              excerpt: "Deadlock prevention eliminates at least one of the four Coffman conditions by design.",
              score: 0.91,
            },
          ];
        }

        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: "assistant",
            content: reply,
            model_name: "llama3.2:3b (Preview RAG)",
            citations,
            timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          },
        ]);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content: err instanceof Error ? err.message : "Could not reach the AI tutor endpoint.",
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    } finally {
      setThinking(false);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-140px)] min-h-[540px] gap-4 animate-fade-in-up">
      {/* Top Control Strip */}
      <div className="glass-panel rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600/35 to-cyan-500/25 border border-violet-400/35 text-violet-200">
            <Cpu className="h-4 w-4" />
          </div>
          <div>
            <div className="text-xs font-semibold text-white">Ollama + PostgreSQL RAG Pipeline</div>
            <div className="text-[11px] text-slate-400">
              {IS_LIVE_API ? "Connected to FastAPI /api/ai/ask" : "Preview mode — grounded sample citations"}
            </div>
          </div>
        </div>

        <select
          value={selectedSubject}
          onChange={(e) => setSelectedSubject(e.target.value)}
          className="input-obsidian rounded-xl px-3 py-1.5 text-xs"
        >
          <option value="all">Search All Approved PDFs</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.code} — {s.title}
            </option>
          ))}
        </select>
      </div>

      {/* Chat Stream */}
      <div className="flex-1 glass-panel rounded-3xl p-4 sm:p-6 overflow-y-auto space-y-5">
        {messages.map((msg) => (
          <div key={msg.id} className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            {msg.role === "assistant" && (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-600/25 border border-violet-400/35 text-violet-200">
                <Bot className="h-4 w-4" />
              </div>
            )}

            <div className={`max-w-[82%] space-y-2.5 ${msg.role === "user" ? "items-end" : "items-start"}`}>
              <div
                className={`rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                  msg.role === "user"
                    ? "bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-lg"
                    : "bg-white/[0.045] border border-white/[0.08] text-slate-200"
                }`}
              >
                {msg.content}
              </div>

              {msg.citations && msg.citations.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1">
                    <Sparkles className="h-3 w-3" /> Retrieved RAG Citations
                  </div>
                  {msg.citations.map((c, idx) => (
                    <div
                      key={`${c.document_id}-${idx}`}
                      className="rounded-xl border border-cyan-400/20 bg-cyan-500/[0.06] px-3 py-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-cyan-200 inline-flex items-center gap-1.5">
                          <FileText className="h-3.5 w-3.5" /> [Source {idx + 1}] {c.title}
                        </span>
                        <span className="font-mono text-[10px] text-emerald-300">
                          {Math.round(c.score * 100)}% match
                        </span>
                      </div>
                      <p className="mt-1 text-slate-400 text-[11px]">{c.excerpt}</p>
                    </div>
                  ))}
                </div>
              )}

              <div className="text-[10px] text-slate-500 px-1">
                {msg.model_name ? `${msg.model_name} • ` : ""}
                {msg.timestamp}
              </div>
            </div>

            {msg.role === "user" && (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-600/25 border border-cyan-400/35 text-cyan-200">
                <UserIcon className="h-4 w-4" />
              </div>
            )}
          </div>
        ))}

        {thinking && (
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-600/25 border border-violet-400/35 text-violet-200 animate-pulse">
              <Sparkles className="h-4 w-4" />
            </div>
            <span>Searching PDF chunks & synthesizing grounded explanation…</span>
          </div>
        )}
      </div>

      {/* Starter Chips + Input */}
      <div className="space-y-2.5">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {STARTER_PROMPTS.map((p) => (
            <button
              key={p}
              onClick={() => askQuestion(p)}
              className="shrink-0 rounded-full border border-white/10 bg-white/[0.04] hover:bg-violet-500/15 hover:border-violet-400/35 px-3 py-1.5 text-[11px] text-slate-300 transition-colors"
            >
              {p}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            askQuestion();
          }}
          className="glass-panel rounded-2xl p-2 flex items-center gap-2"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question about your notes, PDFs, algorithms, or exam topics..."
            className="flex-1 bg-transparent px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={thinking || !input.trim()}
            className="btn-primary rounded-xl px-4 py-2.5 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" /> Ask
          </button>
        </form>
      </div>
    </div>
  );
};
