"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";

type Status = { kind: "idle" } | { kind: "sending" } | { kind: "sent"; replied: boolean; email: string } | { kind: "error"; message: string };

export function ContactForm() {
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [count, setCount] = useState(0);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const body = {
      name: String(f.get("name") ?? ""), email: String(f.get("email") ?? ""), phone: String(f.get("phone") ?? ""),
      organisation: String(f.get("organisation") ?? ""), role: String(f.get("role") ?? "advocate"), message: String(f.get("message") ?? ""),
      consent: f.get("consent") === "on", website: String(f.get("website") ?? ""),
    };
    setStatus({ kind: "sending" });
    try {
      const res = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = (await res.json().catch(() => ({}))) as { error?: string; emailed?: { reply: boolean } };
      if (!res.ok) throw new Error(data.error || "Something went wrong. Please try again.");
      setStatus({ kind: "sent", replied: !!data.emailed?.reply, email: body.email });
      form.reset();
      setCount(0);
    } catch (err) {
      setStatus({ kind: "error", message: (err as Error).message });
    }
  }

  if (status.kind === "sent") {
    return (
      <div className="lp-sent flex flex-col items-start gap-3 rounded-2xl border border-ok-line bg-ok-soft/60 p-6" role="status">
        <CheckCircle2 className="h-8 w-8 text-ok" aria-hidden />
        <h3 className="display text-xl font-semibold">Thank you. Your message has reached us.</h3>
        <p className="text-sm text-ink/80">{status.replied ? <>We have sent a confirmation to <b>{status.email}</b>. If you do not see it in a minute, check your spam folder.</> : "We could not send you a confirmation email just now, but your message is saved and we will reply."} We reply within two working days.</p>
        <button type="button" className="btn-secondary btn-sm" onClick={() => setStatus({ kind: "idle" })}>Send another message</button>
      </div>
    );
  }

  const busy = status.kind === "sending";
  return (
    <form onSubmit={submit} className="space-y-4" noValidate={false}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="c-name">Full name *</label><input id="c-name" name="name" className="input" required minLength={2} maxLength={120} autoComplete="name" placeholder="Adv. Priya Menon" /></div>
        <div><label className="label" htmlFor="c-email">Email *</label><input id="c-email" name="email" type="email" className="input" required maxLength={254} autoComplete="email" placeholder="you@chambers.in" /></div>
        <div><label className="label" htmlFor="c-phone">Phone <span className="font-normal text-muted">(optional)</span></label><input id="c-phone" name="phone" type="tel" className="input" maxLength={20} autoComplete="tel" placeholder="+91 98450 00000" /></div>
        <div><label className="label" htmlFor="c-role">I am</label>
          <select id="c-role" name="role" className="input" defaultValue="advocate">
            <option value="advocate">An advocate</option><option value="law_firm">From a law firm</option><option value="clerk">A clerk or office staff</option><option value="student">A law student</option><option value="other">Something else</option>
          </select>
        </div>
      </div>
      <div><label className="label" htmlFor="c-org">Chambers or firm <span className="font-normal text-muted">(optional)</span></label><input id="c-org" name="organisation" className="input" maxLength={160} autoComplete="organization" placeholder="Menon & Associates, Bengaluru" /></div>
      <div>
        <div className="flex items-baseline justify-between"><label className="label" htmlFor="c-msg">Your question *</label><span className="num text-xs text-muted">{count}/4000</span></div>
        <textarea id="c-msg" name="message" className="input min-h-[130px]" required minLength={10} maxLength={4000} onChange={(e) => setCount(e.target.value.length)} placeholder="Tell us about your practice and what you would like AdvoFlow to do for you." />
      </div>
      {/* Honeypot: hidden from people and screen readers; bots tend to fill every field. */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden"><label htmlFor="c-web">Website</label><input id="c-web" name="website" tabIndex={-1} autoComplete="off" /></div>
      <label className="flex items-start gap-2.5 text-sm text-ink/80">
        <input name="consent" type="checkbox" required className="mt-1 accent-navy-900" />
        <span>I agree that AdvoFlow may store these details and contact me about this enquiry. We never share them or add you to a mailing list.</span>
      </label>
      {status.kind === "error" && <p role="alert" className="rounded-lg border border-danger-line bg-danger-soft px-3 py-2 text-sm text-danger">{status.message}</p>}
      <button className="btn-primary w-full justify-center py-3 text-[15px] sm:w-auto sm:px-6" disabled={busy}>
        {busy ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Sending…</> : <><Send className="h-4 w-4" aria-hidden /> Send message</>}
      </button>
    </form>
  );
}
