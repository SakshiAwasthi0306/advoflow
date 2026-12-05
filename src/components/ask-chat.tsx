"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUp, FileText, RotateCcw } from "lucide-react";
import { AIBadge } from "./ui";

// Chat with the office's Pinecone Assistant. Answers stream in from /api/ai/ask with numbered citations to the
// documents uploaded to the assistant. The conversation lives only in this tab; nothing is saved.

interface Ref { file: string; pages: number[] }
interface Cite { position: number; references: Ref[] }
interface Turn { role: "user" | "assistant"; content: string; cites?: Cite[]; error?: string; done?: boolean }

const SUGGESTIONS = ["Summarise the key points in these documents", "What are the limitation periods mentioned?", "Which documents talk about written statements?"];

const refKey = (r: Ref) => `${r.file}#${r.pages.join(",")}`;
const pagesLabel = (p: number[]) => (p.length ? ` · p. ${p.join(", ")}` : "");

/** The answer with [n] markers at each citation's position, numbered by distinct source. */
function Answer({ turn }: { turn: Turn }) {
  const sources: Ref[] = [];
  const num = (r: Ref) => {
    const i = sources.findIndex((s) => refKey(s) === refKey(r));
    if (i >= 0) return i + 1;
    sources.push(r);
    return sources.length;
  };
  const cites = [...(turn.cites ?? [])].sort((a, b) => a.position - b.position);
  const parts: ReactNode[] = [];
  let at = 0;
  cites.forEach((c, i) => {
    const pos = Math.min(Math.max(c.position, at), turn.content.length);
    parts.push(turn.content.slice(at, pos));
    const nums = [...new Set(c.references.map(num))];
    parts.push(<sup key={i} className="ml-0.5 font-semibold text-accent">[{nums.join(",")}]</sup>);
    at = pos;
  });
  parts.push(turn.content.slice(at));
  return (
    <div>
      <div className="whitespace-pre-wrap leading-relaxed">{parts}{!turn.done && !turn.error && <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse rounded-sm bg-accent align-middle" aria-hidden />}</div>
      {turn.error && <p role="alert" className="mt-2 text-sm text-danger">{turn.error}</p>}
      {sources.length > 0 && (
        <ol className="mt-3 space-y-1 border-t border-line pt-2 text-xs text-muted">
          {sources.map((s, i) => <li key={refKey(s)} className="flex items-center gap-1.5"><span className="font-semibold text-accent">[{i + 1}]</span><FileText className="h-3.5 w-3.5" aria-hidden /><span className="text-ink/80">{s.file}</span>{pagesLabel(s.pages)}</li>)}
        </ol>
      )}
    </div>
  );
}

export function AskChat({ assistantName }: { assistantName: string }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => { end.current?.scrollIntoView({ block: "end", behavior: "smooth" }); }, [turns]);

  const patchLast = (f: (t: Turn) => Turn) => setTurns((ts) => [...ts.slice(0, -1), f(ts[ts.length - 1])]);

  async function ask(question: string) {
    const q = question.trim();
    if (!q || busy) return;
    const history = [...turns.filter((t) => !t.error && t.content), { role: "user" as const, content: q }].slice(-20);
    setTurns((ts) => [...ts, { role: "user", content: q }, { role: "assistant", content: "", cites: [] }]);
    setInput("");
    setBusy(true);
    try {
      const r = await fetch("/api/ai/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ messages: history.map(({ role, content }) => ({ role, content })) }) });
      if (!r.ok || !r.body) {
        const b = await r.json().catch(() => ({}));
        patchLast((t) => ({ ...t, error: b.error ?? "Could not get an answer. Please try again.", done: true }));
        return;
      }
      const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += value;
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const l of lines) {
          if (!l.trim()) continue;
          const e = JSON.parse(l);
          if (e.type === "text") patchLast((t) => ({ ...t, content: t.content + e.text }));
          else if (e.type === "citation") patchLast((t) => ({ ...t, cites: [...(t.cites ?? []), { position: e.position, references: e.references }] }));
          else if (e.type === "error") patchLast((t) => ({ ...t, error: e.error }));
        }
      }
      patchLast((t) => ({ ...t, done: true, error: t.error ?? (t.content ? undefined : "No answer came back. Please try again.") }));
    } catch {
      patchLast((t) => ({ ...t, error: "The connection was interrupted. Please try again.", done: true }));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card flex min-h-[60vh] flex-col">
      <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5" aria-live="polite">
        {turns.length === 0 ? (
          <div className="py-8 text-center">
            <p className="display text-lg font-semibold">Ask {assistantName} about your documents</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted">Answers come only from the documents uploaded to the assistant, with numbered sources you can check.</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((s) => <button key={s} className="btn-secondary btn-sm" onClick={() => ask(s)}>{s}</button>)}
            </div>
          </div>
        ) : turns.map((t, i) => t.role === "user" ? (
          <div key={i} className="flex justify-end"><div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-navy-900 px-4 py-2.5 text-sm text-surface">{t.content}</div></div>
        ) : (
          <div key={i} className="max-w-[92%] rounded-2xl rounded-bl-md border border-line bg-surface px-4 py-3 text-sm">
            <div className="mb-1.5"><AIBadge>{assistantName} · check the sources</AIBadge></div>
            <Answer turn={t} />
          </div>
        ))}
        <div ref={end} />
      </div>
      <form className="flex items-end gap-2 border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); ask(input); }}>
        <label htmlFor="ask-input" className="sr-only">Your question</label>
        <textarea id="ask-input" rows={1} maxLength={4000} className="input max-h-40 min-h-[42px] flex-1 resize-y" placeholder={`Ask ${assistantName} a question…`} value={input} onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(input); } }} />
        {turns.length > 0 && <button type="button" className="btn-ghost btn-sm" disabled={busy} onClick={() => setTurns([])} aria-label="Start a new conversation" title="New conversation"><RotateCcw className="h-4 w-4" /></button>}
        <button type="submit" className="btn-primary !px-3" disabled={busy || !input.trim()} aria-label="Send"><ArrowUp className="h-4 w-4" /></button>
      </form>
    </div>
  );
}
