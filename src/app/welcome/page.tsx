import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, BookOpen, CalendarCheck2, CheckCircle2, FileSearch, Languages, Lock, MessageSquareText, PenLine, ShieldCheck, Sparkles, Upload } from "lucide-react";
import { Seal } from "@/components/ui";
import { ContactForm } from "@/components/contact-form";
import { getSession } from "@/lib/session";
import { config } from "@/lib/config";

export const metadata: Metadata = {
  title: { absolute: "AdvoFlow · The court diary that reads your orders" },
  description: "AdvoFlow reads court orders, keeps your hearing diary and tasks up to date, researches the law and drafts client updates in 14 Indian languages. Nothing is saved until you confirm it.",
};

const DEMO = "https://advoflow-phi.vercel.app";

const STEPS = [
  { icon: Upload, title: "Drop in the order", body: "Upload the PDF from eCourts, a phone photo of a certified copy, or paste the text." },
  { icon: Sparkles, title: "AdvoFlow reads it", body: "The next date, directions, parties and costs are pulled out, each with the exact passage it came from." },
  { icon: PenLine, title: "You confirm", body: "Every fact is a draft until you tick it. Dates that are not written in the order are never filled in." },
  { icon: CalendarCheck2, title: "Everything updates", body: "One confirmation moves the hearing, creates the tasks and drafts the client's message, together." },
];

const FEATURES = [
  { icon: CalendarCheck2, title: "A diary that keeps itself", body: "Today's hearings, the week ahead and every adjournment, grouped the way your day actually runs." },
  { icon: FileSearch, title: "Orders read in seconds", body: "Scanned copies and photos included. About nine seconds and about a rupee an order." },
  { icon: BookOpen, title: "Research from real judgments", body: "67,442 Supreme Court and Karnataka High Court judgments. It cites only what it found, never from memory." },
  { icon: Languages, title: "Clients in their language", body: "Updates drafted in 14 Indian languages from confirmed facts only, sent by you on WhatsApp." },
  { icon: ShieldCheck, title: "You stay the advocate", body: "Only an advocate can confirm a hearing date. Every AI suggestion is marked until a person approves it." },
  { icon: Lock, title: "Your office, sealed", body: "Each office's records are kept apart, documents sit in private storage, and AI providers keep no copies." },
];

export default async function Welcome() {
  const signedIn = config.authMode === "password" && !!(await getSession());
  const primary = signedIn ? { href: "/", label: "Open your diary" } : config.authMode === "demo" ? { href: "/", label: "Open the app" } : { href: "/register", label: "Create your office" };
  return (
    <div className="lp min-h-screen bg-paper">
      {/* Top bar */}
      <header className="lp-nav sticky top-0 z-30 border-b border-line/70 bg-paper/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 sm:px-6">
          <Link href="/welcome" className="flex items-center gap-2.5"><Seal className="h-7 w-7" /><span className="display text-[19px] font-semibold tracking-tight text-navy-900">AdvoFlow</span></Link>
          <nav className="ml-6 hidden gap-6 text-sm text-ink/75 md:flex" aria-label="Sections">
            <a href="#how" className="hover:text-ink">How it works</a><a href="#features" className="hover:text-ink">Features</a><a href="#trust" className="hover:text-ink">Trust</a><a href="#contact" className="hover:text-ink">Contact</a>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            {!signedIn && config.authMode === "password" && <Link href="/login" className="btn-ghost btn-sm">Sign in</Link>}
            <a href="#contact" className="btn-primary btn-sm">Talk to us</a>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div aria-hidden className="lp-aura pointer-events-none absolute inset-0" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-14 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:pb-24 lg:pt-20">
            <div className="lp-rise">
              <div className="kicker mb-4">For advocates and chambers in India</div>
              <h1 className="display text-[40px] font-semibold leading-[1.05] tracking-[-0.03em] text-navy-900 sm:text-[56px]">The court diary that <span className="text-gradient">reads your orders</span>.</h1>
              <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-ink/75">Upload an order and AdvoFlow finds the next date, the directions and the tasks that follow. You check each one against the court&apos;s own words, and your diary, tasks and client updates move together.</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href={primary.href} className="btn-primary px-5 py-3 text-[15px]">{primary.label} <ArrowRight className="h-4 w-4" aria-hidden /></Link>
                <a href={DEMO} className="btn-secondary px-5 py-3 text-[15px]" target="_blank" rel="noopener noreferrer">Try the demo</a>
              </div>
              <p className="mt-4 text-xs text-muted">The demo uses fictional cases only. No sign-up needed.</p>
            </div>

            {/* Product glimpse, drawn in HTML: an order turning into a confirmed hearing */}
            <div className="lp-rise lp-rise-2 relative">
              <div className="card-raised relative overflow-hidden p-5">
                <div className="mb-3 flex items-center justify-between text-xs text-muted"><span className="ref">O.S. 482/2025 · order of 20 Oct 2026</span><span className="ai-chip">AI draft</span></div>
                <div className="rounded-lg bg-paper p-3 font-mono text-[12.5px] leading-relaxed text-ink/80">
                  Defendant sought time to file written statement. Time granted. <mark className="lp-mark">Adjourned to 10-11-2026</mark> for written statement. <mark className="lp-mark lp-mark-2">Costs of Rs. 500</mark> to be paid.
                </div>
                <div className="mt-4 grid gap-2">
                  <div className="lp-fact flex items-center gap-3 rounded-lg border border-line bg-surface px-3 py-2.5"><CalendarCheck2 className="h-4 w-4 text-accent" aria-hidden /><span className="flex-1 text-sm"><span className="text-muted">Next hearing</span> · <b>10 Nov 2026</b></span><CheckCircle2 className="h-4 w-4 text-ok" aria-hidden /></div>
                  <div className="lp-fact lp-fact-2 flex items-center gap-3 rounded-lg border border-line bg-surface px-3 py-2.5"><PenLine className="h-4 w-4 text-ai" aria-hidden /><span className="flex-1 text-sm"><span className="text-muted">Task</span> · File written statement by 10 Nov</span><CheckCircle2 className="h-4 w-4 text-ok" aria-hidden /></div>
                  <div className="lp-fact lp-fact-3 flex items-center gap-3 rounded-lg border border-line bg-surface px-3 py-2.5"><MessageSquareText className="h-4 w-4 text-[rgb(124_112_240)]" aria-hidden /><span className="flex-1 text-sm"><span className="text-muted">Client update</span> · drafted in Kannada</span><CheckCircle2 className="h-4 w-4 text-ok" aria-hidden /></div>
                </div>
              </div>
            </div>
          </div>

          {/* Proof points */}
          <div className="relative border-y border-line/80 bg-surface/70">
            <dl className="mx-auto grid max-w-6xl grid-cols-2 gap-y-6 px-4 py-7 sm:px-6 md:grid-cols-4">
              {[["~9 sec", "to read an order"], ["67,442", "real judgments for research"], ["14", "Indian languages for clients"], ["0", "facts saved without your tick"]].map(([n, l]) => (
                <div key={l} className="text-center"><dt className="display num text-[28px] font-semibold text-navy-900">{n}</dt><dd className="mt-1 text-[13px] text-muted">{l}</dd></div>
              ))}
            </dl>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
          <div className="kicker mb-2">How it works</div>
          <h2 className="display max-w-2xl text-[30px] font-semibold leading-tight tracking-[-0.02em] text-navy-900 sm:text-[36px]">From the court&apos;s order to your diary in under a minute.</h2>
          <ol className="mt-10 grid gap-4 md:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="card relative p-5">
                <div className="mb-4 flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-navy-900 text-surface"><s.icon className="h-5 w-5" aria-hidden /></span><span className="num text-xs font-semibold text-muted">Step {i + 1}</span></div>
                <h3 className="text-[15px] font-semibold">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Features */}
        <section id="features" className="scroll-mt-20 bg-surface/60 py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="kicker mb-2">What you get</div>
            <h2 className="display max-w-2xl text-[30px] font-semibold leading-tight tracking-[-0.02em] text-navy-900 sm:text-[36px]">Less time writing the diary. More time preparing the case.</h2>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f) => (
                <div key={f.title} className="card p-5">
                  <f.icon className="h-6 w-6 text-accent" aria-hidden />
                  <h3 className="mt-4 text-[15px] font-semibold">{f.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted">{f.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Trust */}
        <section id="trust" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
          <div className="theme-feature relative overflow-hidden rounded-2xl p-8 shadow-glow sm:p-12">
            <div className="relative grid gap-8 md:grid-cols-[1.2fr_1fr] md:items-center">
              <div>
                <div className="kicker mb-2">Built for professional responsibility</div>
                <h2 className="display text-[28px] font-semibold leading-tight sm:text-[34px]">The machine does the reading. <span className="text-[rgb(120_182_255)]">The advocate decides.</span></h2>
                <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-muted">AdvoFlow never writes to a case on its own. A hearing date that is not in the order&apos;s own words is dropped, judgments it cannot find in the database are removed, and every confirmation is recorded with who approved it.</p>
              </div>
              <ul className="space-y-3 text-[15px]">
                {["Every extracted date quoted from the order", "Nothing saved until you confirm", "Separate, private records for each office", "No AI provider keeps your documents"].map((t) => <li key={t} className="flex items-start gap-2.5"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[rgb(126_220_176)]" aria-hidden />{t}</li>)}
              </ul>
            </div>
          </div>
        </section>

        {/* Contact */}
        <section id="contact" className="scroll-mt-20 border-t border-line/80 bg-surface/60 py-20">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <div className="kicker mb-2">Contact</div>
              <h2 className="display text-[30px] font-semibold leading-tight tracking-[-0.02em] text-navy-900 sm:text-[36px]">Ask us anything.</h2>
              <p className="mt-4 text-[15px] leading-relaxed text-ink/75">Want to see AdvoFlow with your own orders, set it up for your chambers, or ask how it handles client data? Send a message and we will write back within two working days.</p>
              <ul className="mt-6 space-y-3 text-sm text-ink/80">
                <li className="flex gap-2.5"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ok" aria-hidden />You get an instant confirmation by email.</li>
                <li className="flex gap-2.5"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ok" aria-hidden />A person, not a bot, reads and answers every message.</li>
                <li className="flex gap-2.5"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ok" aria-hidden />Your details are used only to reply to you.</li>
              </ul>
            </div>
            <div className="card-raised relative p-5 sm:p-7"><ContactForm /></div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line/80">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-muted sm:flex-row sm:items-center sm:px-6">
          <span className="flex items-center gap-2"><Seal className="h-5 w-5" /> AdvoFlow</span>
          <span className="sm:ml-auto">Court diary, order review and legal research for advocates in India.</span>
          <a href={DEMO} className="link" target="_blank" rel="noopener noreferrer">Demo</a>
        </div>
      </footer>
    </div>
  );
}
