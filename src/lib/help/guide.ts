// The AdvoFlow help guide: what the in-app chatbot knows about the app itself. Each section is one topic.
// Keep it in step with the app: when a page, button or rule changes, change it here too (tests/ai-help.test.ts
// checks that every page linked here exists).

export interface GuideSection { id: string; title: string; href: string | null; keywords: string; body: string }

export const GUIDE: GuideSection[] = [
  {
    id: "saathi", title: "Saathi, the help chatbot", href: null,
    keywords: "saathi chatbot bot you yourself help helper assistant capabilities can",
    body: `Saathi is the chat helper in the bottom-right corner of every page. Ask how anything in AdvoFlow works: recording and confirming court orders, the case diary, hearings, tasks, clients and client updates, legal research, reports, settings and your account. With AI switched on, Saathi can also look up your own cases, hearings, tasks and clients, e.g. "Which tasks are overdue?" or "What hearings do I have this week?". Saathi can't change anything for you, it points you to the right page. It is separate from the Ask page (/ask), which answers from documents uploaded to the Pinecone Assistant.`,
  },
  {
    id: "about", title: "What AdvoFlow is", href: null,
    keywords: "about overview what advoflow",
    body: `AdvoFlow is a court diary and practice assistant for advocates and chambers in India. You upload a court order; AdvoFlow reads it, proposes the next hearing date, tasks and client updates, and nothing is saved until an advocate confirms it. It also keeps the case diary, hearings calendar, tasks, clients, reports and legal research for the office. AI suggestions are marked as drafts ("pencil") until confirmed ("ink").`,
  },
  {
    id: "today", title: "Today (home page)", href: "/",
    keywords: "home dashboard today bell alerts attention",
    body: `The Today page shows a greeting, today's hearings, what needs attention (orders to review, overdue tasks, tasks to reschedule), "The week ahead" and recent activity. The bell icon at the top lists items needing attention. "Record court order" at the top right starts an upload from any page.`,
  },
  {
    id: "upload", title: "Recording a court order", href: "/upload",
    keywords: "upload record order pdf photo scan paste add",
    body: `Go to Court orders (sidebar) or click "Record court order". Upload a PDF, PNG, JPG or text file, or paste the order text. Up to 4 MB per upload; large phone photos are shrunk automatically; downloaded eCourts PDFs work best. The order is read (by AI when it is switched on, otherwise by fixed rules), matched to a case and held under "Waiting for your review". Nothing changes in your records until you confirm.`,
  },
  {
    id: "review", title: "Reviewing and confirming an order", href: "/upload",
    keywords: "review confirm approve reject verify edit wrong",
    body: `Open an order under "Waiting for your review". You see the original document next to the proposed details: case number, CNR, court, parties, order date, next hearing date, stage, directions and suggested tasks. Each value shows the words from the order it came from. Edit anything that is wrong, then click "Review and confirm": the case, hearing, tasks and client drafts are updated together. If the new hearing date or court differs from the record, you must acknowledge the difference first. "Reject proposed update" keeps the document but changes nothing. A date that is not written in the order is never proposed. Only an advocate or owner can confirm hearing dates.`,
  },
  {
    id: "cases", title: "Case diary", href: "/cases",
    keywords: "case cases diary new edit add",
    body: `Case diary lists every case grouped by its next date, with filters. "Add a case" creates one without an order (/cases/new); you can add orders later. A case page shows case details, the latest order, hearing history, hearing date changes, tasks, documents, the client, client updates and recent activity. You can edit a case, add a hearing, add a task, upload an order for it, and draft a client update in another language.`,
  },
  {
    id: "hearings", title: "Hearings calendar", href: "/calendar",
    keywords: "hearing hearings calendar date dates csv adjourn",
    body: `Hearings shows hearings and deadlines from your confirmed records, as a list or month view, with filters by case, status and type. Hearing statuses: confirmed, awaiting verification, held, superseded (replaced by a later date) and cancelled. You can download the calendar as a CSV file to import into another calendar. There is no live sync with Google or Outlook calendars yet.`,
  },
  {
    id: "tasks", title: "Tasks", href: "/tasks",
    keywords: "task tasks todo overdue due reschedule done complete",
    body: `Tasks lists every task across your cases: overdue, upcoming, no date and completed. Tick a task to complete it, or edit its title, date and priority. Tasks suggested by the AI only appear after you approve the order they came from. When a hearing date moves, tasks tied to the old date are flagged "needs reschedule" so you can move or keep them.`,
  },
  {
    id: "clients", title: "Clients and client updates", href: "/clients",
    keywords: "client clients whatsapp message update language translate",
    body: `Clients holds contact details, preferred language, preferred channel (WhatsApp, phone or email), linked cases and the messages prepared for each client. "Add a client" creates one. When an order is confirmed, AdvoFlow drafts a plain-language update for the client. On the case page you can ask the AI for a draft in any of 14 languages (English, Hindi, Kannada, Tamil, Telugu, Malayalam, Marathi, Gujarati, Bengali, Punjabi, Odia, Urdu, Assamese and Konkani); languages other than English come with an English version to check. Nothing is sent automatically: you edit the draft and open it in WhatsApp yourself.`,
  },
  {
    id: "research", title: "Legal research", href: "/research",
    keywords: "research law judgment judgments provision section precedent",
    body: `Legal research starts from a case's verified order. Pick a case under "Start research" and ask a question. The report lists the issues the order raises, possibly applicable provisions, supporting and contrary judgments, and what to check next. Judgments come from a database of 67,442 real judgments (eCourts open data: Supreme Court and Karnataka High Court), found by keyword search; the AI never invents a judgment, and provisions get a warning to check the BNS/BNSS equivalents. Click "Mark report reviewed" once you have read the sources (each judgment can also be marked reviewed).`,
  },
  {
    id: "ask", title: "Ask (documents assistant)", href: "/ask",
    keywords: "ask mimi pinecone documents",
    body: `The Ask page chats with the office's Pinecone Assistant ("mimi"), which answers only from documents uploaded to it in the Pinecone console, with numbered sources and page numbers. It is separate from this help chatbot.`,
  },
  {
    id: "reports", title: "Reports", href: "/reports",
    keywords: "report reports statistics adjournments",
    body: `Reports shows operational reports from stored records: upcoming hearings (30 days), overdue tasks, pending tasks by case, adjournments per case, orders awaiting verification and research reports awaiting review. There are no outcome predictions or risk scores.`,
  },
  {
    id: "settings", title: "Settings, team and your data", href: "/settings",
    keywords: "settings export import team data backup demo",
    body: `Settings shows the office and team, what is live and what is demo (AI, database, sign-in, research source, OCR, storage, email, calendar, messaging), appearance, "Import from Case Diary" (paste or upload the .json copied from the old Case Diary page), and "Export office data" (owner only; a JSON file of the office's records). The owner can "Load demo workspace" (sample cases) or "Remove demo data" here.`,
  },
  {
    id: "account", title: "Account, sign-in and profile", href: "/profile",
    keywords: "account password login signin sign register profile role otp code logout",
    body: `Create an account at /register (name, email, Indian mobile number and password). On first sign-in you complete your profile, then land on Today. Sign in at /login with email and password; if two-step login is on, a code is emailed to you. "Forgot password?" on the sign-in page sends a reset link. The profile card at the top of the sidebar opens your profile (/profile), where you can change your name, phone number, email address and password (changing the email or password asks for your current password). Roles: owner (everything, including export), advocate (confirms orders and hearing dates), clerk (uploads orders, manages tasks, drafts client updates) and viewer (read only).`,
  },
  {
    id: "navigation", title: "Finding things quickly", href: null,
    keywords: "search find shortcut palette navigate",
    body: `Use the search box at the top to search cases, parties, CNR numbers or clients. Press Cmd+K (Ctrl+K on Windows) or click "Jump to anything" at the bottom of the sidebar to open the command palette. Esc closes it. The sidebar groups pages as Today; Practice (Case diary, Hearings, Tasks, Clients); Orders & research (Court orders, Legal research, Ask); Office (Reports, Settings).`,
  },
  {
    id: "ai-safety", title: "AI, privacy and limits", href: null,
    keywords: "ai privacy safe secure limit limits gemini model",
    body: `AI reads orders, drafts client updates and analyses research, using Gemini 3.8 Flash through OpenRouter with zero-data-retention routing. Every AI answer is checked against the document before you see it, and nothing is saved without your confirmation. AI use is limited per person per hour, per office per day and across the site per day; when a limit is reached you can still enter details by hand. Each office only ever sees its own records. The public demo site has no sign-in and uses fixed rules instead of AI.`,
  },
];

/** The guide as one text block for the chatbot's instructions. */
export const guideText = () => GUIDE.map((s) => `## ${s.title}${s.href ? ` (page: ${s.href})` : ""}\n${s.body}`).join("\n\n");

const WORDS = /[a-z0-9]+/g;
const STOP = new Set(["the", "a", "an", "i", "to", "do", "how", "what", "is", "can", "my", "of", "in", "on", "for", "and", "or", "it", "where", "does", "me", "you", "are", "with", "this", "that", "be", "by"]);
const terms = (s: string) => (s.toLowerCase().match(WORDS) ?? []).filter((w) => w.length > 1 && !STOP.has(w));

/** Without AI (the public demo): the guide sections that best match the question, by shared words. */
export function matchGuide(question: string, limit = 2): GuideSection[] {
  const q = new Set(terms(question).map((w) => w.replace(/s$/, "")));
  if (!q.size) return [];
  const scored = GUIDE.map((s) => {
    const title = terms(`${s.title} ${s.keywords}`).map((w) => w.replace(/s$/, ""));
    const body = terms(s.body).map((w) => w.replace(/s$/, ""));
    const score = new Set(title.filter((w) => q.has(w))).size * 3 + new Set(body.filter((w) => q.has(w))).size;
    return { s, score };
  }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score);
  // A second section only when it matches nearly as well as the best one.
  return scored.filter((x, i) => i === 0 || x.score >= scored[0].score * 0.75).slice(0, limit).map((x) => x.s);
}
