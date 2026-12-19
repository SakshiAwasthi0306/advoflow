"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { ArrowUp, ArrowUpRight, MessagesSquare, RotateCcw, Sparkles, X } from "lucide-react";

// The help chatbot: a bubble in the bottom-right corner of every signed-in page. It answers questions about using
// AdvoFlow and about this office's own cases, hearings, tasks and clients (/api/ai/help). Read-only; the conversation
// stays while the panel is closed and is lost on reload.

interface Link_ { title: string; href: string }
interface Turn { role: "user" | "assistant"; content: string; links?: Link_[]; error?: boolean }

const SUGGESTIONS = ["How do I record a court order?", "What hearings do I have this week?", "Which tasks are overdue?", "How do I send a client update in Hindi?"];

/** The answer text with the pages it mentions turned into links. */
function AnswerText({ text, links }: { text: string; links: Link_[] }) {
  if (!links.length) return <>{text}</>;
  const hrefs = new Set(links.map((l) => l.href));
  const parts = text.split(/((?<![\w/])\/[a-z-]+(?:\/[A-Za-z0-9_-]+)?)/g);
  return <>{parts.map((p, i) => hrefs.has(p) ? <Link key={i} href={p} className="font-medium text-accent underline underline-offset-2">{p}</Link> : <Fragment key={i}>{p}</Fragment>)}</>;
}

export function AskBot({ aiOn }: { aiOn: boolean }) {
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const path = usePathname();
  const end = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, []);
  useEffect(() => { if (open) box.current?.focus(); }, [open]);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [turns, busy]);

  // Pages without the app around them.
  if (["/welcome", "/start"].includes(path)) return null;

  async function ask(question: string) {
    const q = question.trim();
    if (!q || busy) return;
    const history = [...turns.filter((t) => !t.error), { role: "user" as const, content: q }].slice(-20);
    setTurns((ts) => [...ts, { role: "user", content: q }]);
    setInput("");
    setBusy(true);
    try {
      const r = await fetch("/api/ai/help", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ messages: history.map(({ role, content }) => ({ role, content })) }) });
      const b = await r.json().catch(() => ({}));
      setTurns((ts) => [...ts, r.ok && b.answer ? { role: "assistant", content: b.answer, links: b.links ?? [] } : { role: "assistant", content: b.error ?? "Could not get an answer. Please try again.", error: true }]);
    } catch {
      setTurns((ts) => [...ts, { role: "assistant", content: "The connection was interrupted. Please try again.", error: true }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="no-print">
      {/* Kept mounted while closed so the conversation survives closing and reopening. */}
      <section role="dialog" aria-label="AdvoFlow help chat" className={`${open ? "flex" : "hidden"} fixed inset-0 z-[60] flex-col overflow-hidden bg-surface shadow-2xl sm:inset-auto sm:bottom-24 sm:right-6 sm:h-[min(600px,calc(100vh-8rem))] sm:w-[400px] sm:rounded-2xl sm:border sm:border-line`}>
        <header className="flex items-center gap-2 bg-navy-900 px-4 py-3 text-surface">
          <MessagesSquare className="h-5 w-5" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">AdvoFlow help</p>
            <p className="truncate text-xs opacity-75">{aiOn ? "Ask how to use the app, or about your cases and tasks" : "Answers from the AdvoFlow guide"}</p>
          </div>
          {turns.length > 0 && <button type="button" onClick={() => setTurns([])} disabled={busy} className="rounded p-1.5 hover:bg-white/10" aria-label="Start a new conversation" title="New conversation"><RotateCcw className="h-4 w-4" /></button>}
          <button type="button" onClick={() => setOpen(false)} className="rounded p-1.5 hover:bg-white/10" aria-label="Close chat" title="Close"><X className="h-4 w-4" /></button>
        </header>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
          {turns.length === 0 ? (
            <div className="py-3 text-center">
              <Sparkles className="mx-auto h-6 w-6 text-accent" aria-hidden />
              <p className="display mt-2 font-semibold">Hi! How can I help?</p>
              <p className="mx-auto mt-1 max-w-xs text-sm text-muted">{aiOn ? "I know how every page works and can look up your cases, hearings and tasks. I can't change anything for you." : "I can explain how each part of AdvoFlow works."}</p>
              <div className="mt-4 flex flex-col items-stretch gap-2">
                {SUGGESTIONS.slice(0, aiOn ? 4 : 1).concat(aiOn ? [] : ["How do I add a client?"]).map((s) => <button key={s} type="button" className="btn-secondary btn-sm justify-start text-left" onClick={() => ask(s)}>{s}</button>)}
              </div>
            </div>
          ) : turns.map((t, i) => t.role === "user" ? (
            <div key={i} className="flex justify-end"><div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-navy-900 px-3.5 py-2 text-sm text-surface">{t.content}</div></div>
          ) : (
            <div key={i} className={`max-w-[92%] whitespace-pre-wrap rounded-2xl rounded-bl-md border px-3.5 py-2.5 text-sm leading-relaxed ${t.error ? "border-danger/30 text-danger" : "border-line bg-paper"}`} role={t.error ? "alert" : undefined}>
              <AnswerText text={t.content} links={t.links ?? []} />
              {!!t.links?.length && (
                <div className="mt-2 flex flex-wrap gap-1.5 whitespace-normal">
                  {t.links.map((l) => <Link key={l.href} href={l.href} className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-medium hover:border-accent">{l.title}<ArrowUpRight className="h-3 w-3" aria-hidden /></Link>)}
                </div>
              )}
            </div>
          ))}
          {busy && <div className="flex w-16 items-center justify-center gap-1 rounded-2xl rounded-bl-md border border-line bg-paper py-3" aria-label="Thinking">{[0, 1, 2].map((n) => <span key={n} className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted" style={{ animationDelay: `${n * 120}ms` }} />)}</div>}
          <div ref={end} />
        </div>

        <form className="flex items-end gap-2 border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); void ask(input); }}>
          <label htmlFor="help-input" className="sr-only">Your question</label>
          <textarea ref={box} id="help-input" rows={1} maxLength={4000} className="input max-h-32 min-h-[42px] flex-1 resize-none" placeholder="Ask anything about AdvoFlow…" value={input} onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void ask(input); } }} />
          <button type="submit" className="btn-primary !px-3" disabled={busy || !input.trim()} aria-label="Send"><ArrowUp className="h-4 w-4" /></button>
        </form>
        <p className="border-t border-line px-4 py-1.5 text-[11px] leading-snug text-muted">{aiOn ? "AI answers can be wrong: check the page it points to. Nothing is saved." : "The public demo has no AI, so answers come from the guide."}</p>
      </section>

      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={open ? "Close help chat" : "Open help chat"} title={open ? "Close" : "Ask AdvoFlow"}
        className={`fixed bottom-6 right-6 z-[60] h-14 w-14 items-center justify-center rounded-full bg-navy-900 text-surface shadow-lg transition hover:scale-105 focus:outline-none focus-visible:ring-4 focus-visible:ring-accent/40 ${open ? "hidden sm:flex" : "flex"}`}>
        {open ? <X className="h-6 w-6" /> : <MessagesSquare className="h-6 w-6" />}
      </button>
    </div>
  );
}
