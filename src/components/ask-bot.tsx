"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { ArrowUp, ArrowUpRight, RotateCcw, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { Saathi, type SaathiMood } from "./saathi";

// The help chatbot, Saathi: a character in the bottom-right corner of every signed-in page. It answers questions about
// using AdvoFlow and about this office's own cases, hearings, tasks and clients (/api/ai/help). Read-only; the
// conversation stays while the panel is closed and is lost on reload. Feedback buttons only change Saathi's reaction:
// nothing is recorded.

interface Link_ { title: string; href: string }
interface Turn { role: "user" | "assistant"; content: string; links?: Link_[]; error?: boolean; feedback?: "up" | "down" }
interface Tip { q: string; data?: boolean } // data: needs the office's records, so only with AI

const TIPS: [string, Tip[]][] = [
  ["/cases", [{ q: "Which cases have no next date?", data: true }, { q: "How do I add a case?" }, { q: "How do I edit a case?" }]],
  ["/calendar", [{ q: "What hearings do I have this week?", data: true }, { q: "How do I export my calendar?" }, { q: "What does 'superseded' mean?" }]],
  ["/tasks", [{ q: "Which tasks are overdue?", data: true }, { q: "What does 'needs reschedule' mean?" }, { q: "How do I complete a task?" }]],
  ["/clients", [{ q: "How do I send a client update in Hindi?" }, { q: "Which clients prefer WhatsApp?", data: true }, { q: "How do I add a client?" }]],
  ["/upload", [{ q: "How do I record a court order?" }, { q: "What happens when I confirm an order?" }, { q: "Which orders are waiting for review?", data: true }]],
  ["/review", [{ q: "What happens when I confirm an order?" }, { q: "What if a detail is wrong?" }, { q: "What does rejecting do?" }]],
  ["/research", [{ q: "How does legal research work?" }, { q: "Where do the judgments come from?" }]],
  ["/reports", [{ q: "What do the reports show?" }, { q: "Which case has the most adjournments?", data: true }]],
  ["/settings", [{ q: "How do I export my data?" }, { q: "How do I import from Case Diary?" }, { q: "What can each role do?" }]],
  ["/profile", [{ q: "How do I change my password?" }, { q: "How do I change my email?" }]],
  ["/", [{ q: "What's on my plate today?", data: true }, { q: "Which tasks are overdue?", data: true }, { q: "How do I record a court order?" }, { q: "What can you help me with?" }]],
];
const tipsFor = (path: string, ai: boolean) => (TIPS.find(([p]) => p === "/" ? path === "/" : path.startsWith(p))?.[1] ?? TIPS.at(-1)![1]).filter((t) => ai || !t.data).map((t) => t.q);

const THINKING = ["Flipping through your diary…", "Checking the guide…", "Looking that up…", "Almost there…"];
const NUDGE_KEY = "advoflow.saathi.nudged";

/** The answer text with the pages it mentions turned into links. */
function AnswerText({ text, links }: { text: string; links: Link_[] }) {
  if (!links.length) return <>{text}</>;
  const hrefs = new Set(links.map((l) => l.href));
  const parts = text.split(/((?<![\w/])\/[a-z-]+(?:\/[A-Za-z0-9_-]+)?)/g);
  return <>{parts.map((p, i) => hrefs.has(p) ? <Link key={i} href={p} className="font-medium text-accent underline underline-offset-2">{p}</Link> : <Fragment key={i}>{p}</Fragment>)}</>;
}

/** Reveals the newest answer a few characters at a time; a click shows it all. Instant under reduced motion. */
function useReveal(text: string, active: boolean) {
  const [n, setN] = useState(active ? 0 : text.length);
  useEffect(() => {
    if (!active || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setN(text.length); return; }
    setN(0);
    const step = Math.max(2, Math.ceil(text.length / 70)); // about 1.2 s whatever the length
    const t = setInterval(() => setN((x) => { if (x + step >= text.length) { clearInterval(t); return text.length; } return x + step; }), 16);
    return () => clearInterval(t);
  }, [text, active]);
  return { shown: text.slice(0, n), done: n >= text.length, skip: () => setN(text.length) };
}

function Answer({ turn, latest, onFeedback, onDone }: { turn: Turn; latest: boolean; onFeedback: (f: "up" | "down") => void; onDone: () => void }) {
  const { shown, done, skip } = useReveal(turn.content, latest && !turn.error);
  useEffect(() => { if (done && latest) onDone(); }, [done, latest, onDone]);
  return (
    <div className="saathi-msg flex items-start gap-2">
      <Saathi size={28} mood={turn.error ? "sad" : turn.feedback === "up" ? "happy" : turn.feedback === "down" ? "sad" : "idle"} className="mt-0.5 shrink-0" />
      <div className="min-w-0 max-w-[86%]">
        <div onClick={skip} className={`whitespace-pre-wrap rounded-2xl rounded-bl-md border px-3.5 py-2.5 text-sm leading-relaxed ${turn.error ? "border-danger/30 bg-danger-soft text-danger" : "border-ai-line bg-ai-soft/60"}`} role={turn.error ? "alert" : undefined}>
          {done ? <AnswerText text={turn.content} links={turn.links ?? []} /> : <span className="saathi-caret">{shown}</span>}
          {done && !!turn.links?.length && (
            <div className="mt-2 flex flex-wrap gap-1.5 whitespace-normal">
              {turn.links.map((l) => <Link key={l.href} href={l.href} className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-medium transition hover:-translate-y-px hover:border-accent">{l.title}<ArrowUpRight className="h-3 w-3" aria-hidden /></Link>)}
            </div>
          )}
        </div>
        {done && !turn.error && (
          <div className="mt-1 flex items-center gap-1 pl-1 text-xs text-muted">
            {turn.feedback ? <span className="saathi-msg">{turn.feedback === "up" ? "Glad that helped!" : "Sorry about that. Try rephrasing, or open the page I linked."}</span> : <>
              <span>Helpful?</span>
              <button type="button" onClick={() => onFeedback("up")} className="rounded p-1 hover:bg-ok-soft hover:text-ok" aria-label="Yes, helpful"><ThumbsUp className="h-3.5 w-3.5" /></button>
              <button type="button" onClick={() => onFeedback("down")} className="rounded p-1 hover:bg-danger-soft hover:text-danger" aria-label="Not helpful"><ThumbsDown className="h-3.5 w-3.5" /></button>
            </>}
          </div>
        )}
      </div>
    </div>
  );
}

export function AskBot({ aiOn }: { aiOn: boolean }) {
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [mood, setMood] = useState<SaathiMood>("idle");
  const [thinking, setThinking] = useState(0);
  const [nudge, setNudge] = useState(false);
  const [revealed, setRevealed] = useState(true);
  const path = usePathname();
  const end = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const moodTimer = useRef<ReturnType<typeof setTimeout>>();

  const react = (m: SaathiMood, ms = 1800) => { clearTimeout(moodTimer.current); setMood(m); moodTimer.current = setTimeout(() => setMood("idle"), ms); };

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, []);
  // Say hello once per browser session, a few seconds after the first page loads.
  useEffect(() => {
    let seen = false;
    try { seen = sessionStorage.getItem(NUDGE_KEY) === "1"; } catch { /* storage blocked: still fine to nudge */ }
    if (seen) return;
    const t = setTimeout(() => setNudge(true), 5000);
    return () => clearTimeout(t);
  }, []);
  const dismissNudge = () => { setNudge(false); try { sessionStorage.setItem(NUDGE_KEY, "1"); } catch { /* ignore */ } };
  useEffect(() => {
    if (!open) return;
    dismissNudge();
    box.current?.focus();
    if (!turns.length) react("wave", 2000);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- greet on opening only
  }, [open]);
  useEffect(() => {
    if (!busy) return;
    setThinking(0);
    const t = setInterval(() => setThinking((n) => (n + 1) % THINKING.length), 1400);
    return () => clearInterval(t);
  }, [busy]);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [turns, busy, revealed]);

  // Pages without the app around them.
  if (["/welcome", "/start"].includes(path)) return null;

  const tips = tipsFor(path, aiOn);
  const asked = new Set(turns.filter((t) => t.role === "user").map((t) => t.content));
  const followUps = tips.filter((q) => !asked.has(q)).slice(0, 2);
  const last = turns.at(-1);

  async function ask(question: string) {
    const q = question.trim();
    if (!q || busy) return;
    const history = [...turns.filter((t) => !t.error), { role: "user" as const, content: q }].slice(-20);
    setTurns((ts) => [...ts, { role: "user", content: q }]);
    setInput("");
    setBusy(true);
    clearTimeout(moodTimer.current);
    setMood("thinking");
    try {
      const r = await fetch("/api/ai/help", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ messages: history.map(({ role, content }) => ({ role, content })) }) });
      const b = await r.json().catch(() => ({}));
      const ok = r.ok && b.answer;
      setRevealed(false);
      setTurns((ts) => [...ts, ok ? { role: "assistant", content: b.answer, links: b.links ?? [] } : { role: "assistant", content: b.error ?? "Could not get an answer. Please try again.", error: true }]);
      react(ok ? "happy" : "sad", ok ? 1800 : 2600);
    } catch {
      setTurns((ts) => [...ts, { role: "assistant", content: "The connection was interrupted. Please try again.", error: true }]);
      react("sad", 2600);
    } finally {
      setBusy(false);
    }
  }
  const feedback = (i: number, f: "up" | "down") => {
    setTurns((ts) => ts.map((t, j) => (j === i ? { ...t, feedback: f } : t)));
    react(f === "up" ? "happy" : "sad", 2200);
  };

  return (
    <div className="no-print">
      {/* Kept mounted while closed so the conversation survives closing and reopening. */}
      <section role="dialog" aria-label="Saathi, the AdvoFlow help chat" className={`${open ? "flex" : "hidden"} fixed inset-0 z-[60] flex-col overflow-hidden bg-surface shadow-2xl sm:inset-auto sm:bottom-24 sm:right-6 sm:h-[min(620px,calc(100vh-8rem))] sm:w-[400px] sm:rounded-2xl sm:border sm:border-line`}>
        <header className="flex items-center gap-3 border-b border-line bg-gradient-to-r from-accent-soft to-ai-soft px-4 py-3">
          <Saathi mood={busy ? "thinking" : mood} size={42} track={open} />
          <div className="min-w-0 flex-1">
            <p className="display truncate font-semibold text-navy-900">Saathi</p>
            <p className="flex items-center gap-1.5 truncate text-xs text-muted">
              <span className={`h-1.5 w-1.5 rounded-full ${busy ? "animate-pulse bg-ai" : "bg-ok"}`} aria-hidden />
              {busy ? THINKING[thinking] : aiOn ? "Your AdvoFlow guide · knows your cases" : "Your AdvoFlow guide"}
            </p>
          </div>
          {turns.length > 0 && <button type="button" onClick={() => { setTurns([]); react("wave", 1600); }} disabled={busy} className="rounded p-1.5 text-muted hover:bg-surface/70 hover:text-ink" aria-label="Start a new conversation" title="New conversation"><RotateCcw className="h-4 w-4" /></button>}
          <button type="button" onClick={() => setOpen(false)} className="rounded p-1.5 text-muted hover:bg-surface/70 hover:text-ink" aria-label="Close chat" title="Close"><X className="h-4 w-4" /></button>
        </header>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
          {turns.length === 0 ? (
            <div className="saathi-msg py-2 text-center">
              <Saathi mood={mood === "idle" ? "happy" : mood} size={84} track={open} className="mx-auto" />
              <p className="display mt-2 text-lg font-semibold">Namaste! I&apos;m Saathi.</p>
              <p className="mx-auto mt-1 max-w-xs text-sm text-muted">{aiOn ? "I know every corner of AdvoFlow and can look up your cases, hearings and tasks. Ask me anything!" : "I know every corner of AdvoFlow. Ask me how anything works!"}</p>
              <p className="kicker mt-4 !text-[10px]">Try asking</p>
              <div className="mt-2 flex flex-col items-stretch gap-2">
                {tips.slice(0, 3).map((s) => <button key={s} type="button" className="btn-secondary btn-sm justify-start text-left transition hover:-translate-y-px" onClick={() => ask(s)}>{s}</button>)}
              </div>
            </div>
          ) : turns.map((t, i) => t.role === "user" ? (
            <div key={i} className="saathi-msg flex justify-end"><div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-navy-900 px-3.5 py-2 text-sm text-surface">{t.content}</div></div>
          ) : (
            <Answer key={i} turn={t} latest={i === turns.length - 1} onFeedback={(f) => feedback(i, f)} onDone={() => setRevealed(true)} />
          ))}
          {busy && (
            <div className="saathi-msg flex items-end gap-2">
              <Saathi size={28} mood="thinking" className="mb-1 shrink-0" />
              <div className="flex items-center gap-1 rounded-2xl rounded-bl-md border border-ai-line bg-ai-soft/60 px-4 py-3" aria-label="Saathi is thinking">
                {[0, 1, 2].map((n) => <span key={n} className="h-1.5 w-1.5 animate-bounce rounded-full bg-ai" style={{ animationDelay: `${n * 120}ms` }} />)}
              </div>
            </div>
          )}
          {!busy && revealed && last?.role === "assistant" && followUps.length > 0 && (
            <div className="saathi-msg flex flex-wrap gap-1.5 pl-9">
              {followUps.map((q) => <button key={q} type="button" onClick={() => ask(q)} className="rounded-full border border-accent-line bg-accent-soft px-3 py-1 text-xs font-medium text-accent transition hover:-translate-y-px">{q}</button>)}
            </div>
          )}
          <div ref={end} />
        </div>

        <form className="flex items-end gap-2 border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); void ask(input); }}>
          <label htmlFor="help-input" className="sr-only">Your question</label>
          <textarea ref={box} id="help-input" rows={1} maxLength={4000} className="input max-h-32 min-h-[42px] flex-1 resize-none" placeholder="Ask Saathi anything about AdvoFlow…" value={input} onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void ask(input); } }} />
          <button type="submit" className="btn-primary !px-3" disabled={busy || !input.trim()} aria-label="Send"><ArrowUp className="h-4 w-4" /></button>
        </form>
        <p className="px-4 pb-2 text-[11px] leading-snug text-muted">{aiOn ? "Saathi can be wrong: check the page it points to. It can't change anything, and nothing is saved." : "The public demo has no AI, so Saathi answers from the AdvoFlow guide."}</p>
      </section>

      {nudge && !open && (
        <div className="saathi-nudge fixed bottom-[5.5rem] right-6 z-[60] max-w-[230px] rounded-2xl rounded-br-md border border-line bg-surface px-3.5 py-2.5 text-sm shadow-lg">
          <button type="button" onClick={dismissNudge} className="absolute -right-2 -top-2 rounded-full border border-line bg-surface p-0.5 text-muted hover:text-ink" aria-label="Dismiss"><X className="h-3 w-3" /></button>
          <button type="button" onClick={() => setOpen(true)} className="text-left"><span className="font-semibold">Hi, I&apos;m Saathi! 👋</span><br /><span className="text-muted">Stuck somewhere? Ask me anything about AdvoFlow.</span></button>
        </div>
      )}

      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={open ? "Close Saathi" : "Chat with Saathi, the AdvoFlow helper"} title={open ? "Close" : "Ask Saathi"}
        className={`saathi-launch fixed bottom-5 right-5 z-[60] h-16 w-16 items-center justify-center rounded-full border border-line bg-surface shadow-lg transition hover:shadow-xl focus:outline-none focus-visible:ring-4 focus-visible:ring-accent/40 ${open ? "hidden sm:flex" : "flex"}`}>
        {open ? <X className="h-6 w-6 text-ink" /> : <Saathi mood={nudge ? "wave" : "idle"} size={52} track />}
      </button>
    </div>
  );
}
