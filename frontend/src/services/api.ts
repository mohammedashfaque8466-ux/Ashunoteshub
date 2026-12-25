/**
 * Unified API Client for Ashustudy Hub
 * - Live Mode: active when VITE_API_URL is set (connects to FastAPI + PostgreSQL + Ollama RAG).
 * - Interactive Preview Mode: active when VITE_API_URL is empty (lets you deploy and preview on Vercel instantly).
 */

const RAW_BASE = (import.meta.env.VITE_API_URL as string | undefined) || "";
export const API_BASE_URL = RAW_BASE.replace(/\/+$/, "");
export const IS_LIVE_API = Boolean(API_BASE_URL);

const ACCESS_KEY = "ashu_access_token";
const REFRESH_KEY = "ashu_refresh_token";

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(ACCESS_KEY);
  } catch {
    return null;
  }
}

export function setStoredTokens(access: string, refresh?: string): void {
  try {
    localStorage.setItem(ACCESS_KEY, access);
    if (refresh) localStorage.setItem(REFRESH_KEY, refresh);
  } catch {
    // ignore storage errors
  }
}

export function clearStoredTokens(): void {
  try {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  } catch {
    // ignore storage errors
  }
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  if (!IS_LIVE_API) {
    throw new Error("LIVE_API_NOT_CONFIGURED");
  }

  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type") && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.detail) detail = String(errBody.detail);
    } catch {
      // keep fallback detail
    }
    throw new Error(detail);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export async function fetchDocumentBlobUrl(docId: string): Promise<string> {
  if (!IS_LIVE_API) {
    throw new Error("LIVE_API_NOT_CONFIGURED");
  }
  const token = getStoredToken();
  const headers = new Headers();
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  const res = await fetch(`${API_BASE_URL}/api/documents/${docId}/download`, { headers });
  if (!res.ok) {
    let detail = `Could not load PDF (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.detail) detail = String(errBody.detail);
    } catch {
      // keep fallback detail
    }
    throw new Error(detail);
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function verifyPdfHeaderInBrowser(file: File): Promise<{ valid: boolean; reason?: string; sha256?: string }> {
  if (!file.name.toLowerCase().endsWith(".pdf")) {
    return { valid: false, reason: "Only .pdf files are accepted by Ashustudy Hub security policy." };
  }
  const head = await file.slice(0, 5).text();
  if (head !== "%PDF-") {
    return { valid: false, reason: "Invalid PDF signature (%PDF- magic bytes missing). Upload blocked." };
  }
  try {
    const buffer = await file.arrayBuffer();
    const digest = await crypto.subtle.digest("SHA-256", buffer);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    return { valid: true, sha256: hex };
  } catch {
    return { valid: true };
  }
}
