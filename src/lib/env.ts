import { z } from "zod";

// Environment variables, validated once at startup. Nothing here is sent to the browser, and problems are
// reported by variable NAME only — values (URLs, keys, passwords) never appear in messages or logs.

const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const opt = <T extends z.ZodTypeAny>(t: T) => z.preprocess(blank, t.optional());
const postgresUrl = z.string().refine((s) => /^postgres(ql)?:\/\//.test(s), "must be a postgres:// or postgresql:// URL");

const schema = z.object({
  NODE_ENV: opt(z.enum(["development", "production", "test"])),
  APP_URL: opt(z.string().url("must be a full URL such as https://advoflow.example.com")),
  AUTH_MODE: opt(z.string()),
  AUTH_SECRET: opt(z.string()),
  DATABASE_URL: opt(postgresUrl),
  DATABASE_URL_UNPOOLED: opt(postgresUrl),
  DOCUMENT_STORAGE_DIR: opt(z.string()),
  ADVOFLOW_DATA_DIR: opt(z.string()),
  BLOB_READ_WRITE_TOKEN: opt(z.string()),
  ANTHROPIC_API_KEY: opt(z.string()),
  ANTHROPIC_MODEL: opt(z.string()),
  GEMINI_API_KEY: opt(z.string()),
  GEMINI_MODEL: opt(z.string().regex(/^gemini-[a-z0-9.-]+$/, "must be a Gemini model id such as gemini-3.8-flash")),
  OPENROUTER_API_KEY: opt(z.string()),
  OPENROUTER_MODEL: opt(z.string().regex(/^[a-z0-9-]+\/[a-z0-9.:-]+$/, "must be an OpenRouter model id such as google/gemini-3.8-flash")),
  AI_ZERO_DATA_RETENTION: opt(z.enum(["true", "false"])),
  AI_IN_DEMO: opt(z.enum(["true", "false"])),
  PINECONE_API_KEY: opt(z.string()),
  PINECONE_ASSISTANT_HOST: opt(z.string().url()),
  PINECONE_ASSISTANT: opt(z.string().regex(/^[a-z0-9-]{1,63}$/, "must be a Pinecone assistant name such as mimi")),
  AI_TIMEOUT_MS: opt(z.coerce.number().int().min(5_000).max(120_000)),
  AI_MAX_OUTPUT_TOKENS: opt(z.coerce.number().int().min(1_024).max(65_536)),
  AI_MAX_INPUT_CHARS: opt(z.coerce.number().int().min(2_000).max(400_000)),
  AI_USER_HOURLY_LIMIT: opt(z.coerce.number().int().min(1).max(10_000)),
  AI_OFFICE_DAILY_LIMIT: opt(z.coerce.number().int().min(1).max(100_000)),
  AI_SITE_DAILY_LIMIT: opt(z.coerce.number().int().min(1).max(1_000_000)),
  RESEARCH_CONNECTOR: opt(z.enum(["demo", "opendata", "indiankanoon", "none"])),
  INDIAN_KANOON_API_TOKEN: opt(z.string()),
  LOG_LEVEL: opt(z.enum(["debug", "info", "warn", "error"])),
  ALLOW_REGISTRATION: opt(z.enum(["true", "false"])),
  EMAIL_DELIVERY: opt(z.enum(["resend", "log"])),
  TWO_STEP_LOGIN: opt(z.enum(["required", "off"])),
  SMS_DELIVERY: opt(z.enum(["log", "none"])),
  RESEND_API_KEY: opt(z.string()),
  EMAIL_FROM: opt(z.string()),
  SUPABASE_URL: opt(z.string().url().refine((u) => u.startsWith("https://"), "must be your Supabase project URL, e.g. https://abcd.supabase.co")),
  SUPABASE_ANON_KEY: opt(z.string()),
  CONTACT_EMAIL_PROVIDER: opt(z.enum(["gmail", "resend"])),
  GMAIL_USER: opt(z.string().email("must be the Gmail address that sends the emails")),
  GMAIL_APP_PASSWORD: opt(z.string()),
  CONTACT_NOTIFY_TO: opt(z.string().email("must be the email address that receives new enquiries")),
  VERCEL: opt(z.string()),
});

export interface EnvIssue {
  variable: string;
  message: string;
}

export interface Env {
  appUrl: string | null;
  authMode: "demo" | "password";
  authSecret: string;
  databaseUrl: string;
  databaseUrlUnpooled: string;
  storageDir: string;
  dataDir: string;
  blobToken: string;
  anthropicKey: string;
  anthropicModel: string;
  /** Google Gemini (server-side only). Preferred AI provider when set. */
  geminiKey: string;
  geminiModel: string;
  /** OpenRouter (OpenAI-compatible gateway), used when GEMINI_API_KEY is not set. */
  openRouterKey: string;
  openRouterModel: string;
  /** Route AI requests only to providers that keep no data (OpenRouter `zdr`; also `data_collection: deny`). */
  aiZeroRetention: boolean;
  /** AI is used on sign-in deployments; the shared public demo keeps the rule-based extractor unless AI_IN_DEMO=true. */
  aiInDemo: boolean;
  /** Pinecone Assistant answering questions from the documents uploaded to it (the "Ask" page). */
  pinecone: { key: string; assistant: string; host: string };
  ai: { timeoutMs: number; maxOutputTokens: number; maxInputChars: number; userHourlyLimit: number; officeDailyLimit: number; siteDailyLimit: number };
  researchConnector: "demo" | "indiankanoon" | "opendata" | "none";
  indianKanoonToken: string;
  logLevel: "debug" | "info" | "warn" | "error";
  allowRegistration: boolean;
  /** Password mode: "required" (default) = emailed code after the password; "off" = password only. */
  twoStepLogin: "required" | "off";
  /** How sign-in codes reach people: "resend" (real email), "log" (server log; development/testing only), "none". */
  emailDelivery: "resend" | "log" | "none";
  /** Mobile verification codes: "log" (server log, development/tests only) or "none" (no SMS provider yet). */
  smsDelivery: "log" | "none";
  resendApiKey: string;
  emailFrom: string;
  onVercel: boolean;
  /** Website contact form: each enquiry is saved to Supabase (RLS, insert-only for the website) and emailed. */
  contact: { supabaseUrl: string; supabaseKey: string; provider: "gmail" | "resend" | "none"; gmailUser: string; gmailAppPassword: string; notifyTo: string };
  issues: EnvIssue[];
}

/** Parse and cross-check configuration. Never throws: invalid settings fall back safely and are listed in `issues`. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const issues: EnvIssue[] = [];
  const r = schema.safeParse(source);
  const raw: Partial<z.infer<typeof schema>> = {};
  if (r.success) Object.assign(raw, r.data);
  else {
    // Keep every valid variable; drop the invalid ones and say which.
    const bad = new Set(r.error.issues.map((i) => String(i.path[0])));
    // Zod's own enum message repeats the value it received; describe the allowed values instead.
    for (const i of r.error.issues) issues.push({ variable: String(i.path[0]), message: i.code === "invalid_enum_value" ? `must be one of: ${i.options.join(", ")}` : i.message });
    const partial = schema.partial().safeParse(Object.fromEntries(Object.entries(source).filter(([k]) => !bad.has(k))));
    if (partial.success) Object.assign(raw, partial.data);
  }

  // Fail closed: anything other than an explicit "demo" (or unset) means sign-in is required.
  const mode = raw.AUTH_MODE?.trim().toLowerCase();
  const authMode = !mode || mode === "demo" ? "demo" : "password";
  if (mode && mode !== "demo" && mode !== "password") issues.push({ variable: "AUTH_MODE", message: 'must be "demo" or "password"; treated as "password" so data is not exposed' });
  if (authMode === "password" && (raw.AUTH_SECRET ?? "").length < 32) issues.push({ variable: "AUTH_SECRET", message: "is required in password mode and must be at least 32 characters; nobody can sign in until it is set" });
  if (authMode === "password" && !raw.DATABASE_URL) issues.push({ variable: "DATABASE_URL", message: "is required in password mode (accounts and sessions are stored in PostgreSQL); nobody can sign in until it is set" });
  if (raw.ALLOW_REGISTRATION === "true" && authMode !== "password") issues.push({ variable: "ALLOW_REGISTRATION", message: "only applies in password mode" });

  // Sign-in codes: real email when a Resend key is set; otherwise the server log, but only in development or when
  // EMAIL_DELIVERY=log is chosen explicitly (e.g. automated tests). In production with neither, nobody can finish signing in.
  const emailDelivery: Env["emailDelivery"] =
    raw.EMAIL_DELIVERY ?? (raw.RESEND_API_KEY ? "resend" : raw.NODE_ENV === "production" ? "none" : "log");
  const twoStepLogin = raw.TWO_STEP_LOGIN ?? "required";
  if (authMode === "password" && twoStepLogin === "required") {
    if (emailDelivery === "resend" && !raw.RESEND_API_KEY) issues.push({ variable: "RESEND_API_KEY", message: 'is required when EMAIL_DELIVERY is "resend"' });
    if (emailDelivery === "resend" && !raw.EMAIL_FROM) issues.push({ variable: "EMAIL_FROM", message: 'is required to send sign-in codes, e.g. "AdvoFlow <signin@yourdomain.in>" (a domain verified in Resend)' });
    if (emailDelivery === "none") issues.push({ variable: "RESEND_API_KEY", message: "is not set, so sign-in codes cannot be emailed and nobody can finish signing in" });
    if (emailDelivery === "log" && raw.NODE_ENV === "production") issues.push({ variable: "EMAIL_DELIVERY", message: '"log" writes sign-in codes to the server log: for testing only, never for real users' });
  }

  const onVercel = !!raw.VERCEL;
  if (onVercel && !raw.DATABASE_URL) issues.push({ variable: "DATABASE_URL", message: "is required on Vercel: the local file store does not persist on serverless hosting" });

  const researchConnector = raw.RESEARCH_CONNECTOR ?? "demo";
  if (researchConnector === "opendata" && !raw.DATABASE_URL) issues.push({ variable: "RESEARCH_CONNECTOR", message: '"opendata" needs DATABASE_URL (the judgments are stored in PostgreSQL)' });
  if (researchConnector === "indiankanoon" && !raw.INDIAN_KANOON_API_TOKEN) issues.push({ variable: "INDIAN_KANOON_API_TOKEN", message: 'is required when RESEARCH_CONNECTOR is "indiankanoon"' });

  // Contact form email: Gmail (with an app password) or Resend (with a verified domain), whichever is configured.
  const gmailReady = !!(raw.GMAIL_USER && raw.GMAIL_APP_PASSWORD);
  const contactProvider: Env["contact"]["provider"] = raw.CONTACT_EMAIL_PROVIDER ?? (gmailReady ? "gmail" : raw.RESEND_API_KEY && raw.EMAIL_FROM ? "resend" : "none");
  if (contactProvider === "gmail" && !gmailReady) issues.push({ variable: "GMAIL_APP_PASSWORD", message: 'GMAIL_USER and GMAIL_APP_PASSWORD are both required when CONTACT_EMAIL_PROVIDER is "gmail"' });
  if (!!raw.SUPABASE_URL !== !!raw.SUPABASE_ANON_KEY) issues.push({ variable: raw.SUPABASE_URL ? "SUPABASE_ANON_KEY" : "SUPABASE_URL", message: "SUPABASE_URL and SUPABASE_ANON_KEY must both be set for the contact form to save enquiries" });

  return {
    appUrl: raw.APP_URL ?? null,
    authMode,
    authSecret: raw.AUTH_SECRET ?? "",
    databaseUrl: raw.DATABASE_URL ?? "",
    databaseUrlUnpooled: raw.DATABASE_URL_UNPOOLED ?? "",
    storageDir: raw.DOCUMENT_STORAGE_DIR ?? ".data/uploads",
    dataDir: raw.ADVOFLOW_DATA_DIR ?? ".data",
    blobToken: raw.BLOB_READ_WRITE_TOKEN ?? "",
    anthropicKey: raw.ANTHROPIC_API_KEY ?? "",
    anthropicModel: raw.ANTHROPIC_MODEL ?? "claude-sonnet-4-5",
    geminiKey: raw.GEMINI_API_KEY ?? "",
    // Latest stable Flash model per https://ai.google.dev/gemini-api/docs/models (checked 2026-10-23).
    geminiModel: raw.GEMINI_MODEL ?? "gemini-3.8-flash",
    openRouterKey: raw.OPENROUTER_API_KEY ?? "",
    // Same model through OpenRouter; listed with structured outputs at https://openrouter.ai/api/v1/models (checked 2026-10-23).
    openRouterModel: raw.OPENROUTER_MODEL ?? "google/gemini-3.8-flash",
    aiZeroRetention: raw.AI_ZERO_DATA_RETENTION !== "false",
    aiInDemo: raw.AI_IN_DEMO === "true",
    pinecone: { key: raw.PINECONE_API_KEY ?? "", assistant: raw.PINECONE_ASSISTANT ?? "mimi", host: raw.PINECONE_ASSISTANT_HOST ?? "" },
    ai: {
      timeoutMs: raw.AI_TIMEOUT_MS ?? 30_000,
      maxOutputTokens: raw.AI_MAX_OUTPUT_TOKENS ?? 8_192,
      maxInputChars: raw.AI_MAX_INPUT_CHARS ?? 60_000,
      userHourlyLimit: raw.AI_USER_HOURLY_LIMIT ?? 30,
      officeDailyLimit: raw.AI_OFFICE_DAILY_LIMIT ?? 200,
      // Across everyone on this deployment: with open sign-up, new offices must not multiply the bill.
      siteDailyLimit: raw.AI_SITE_DAILY_LIMIT ?? 300,
    },
    researchConnector,
    indianKanoonToken: raw.INDIAN_KANOON_API_TOKEN ?? "",
    logLevel: raw.LOG_LEVEL ?? (raw.NODE_ENV === "development" ? "debug" : "info"),
    allowRegistration: raw.ALLOW_REGISTRATION === "true",
    twoStepLogin,
    emailDelivery,
    smsDelivery: raw.SMS_DELIVERY ?? (raw.NODE_ENV === "production" ? "none" : "log"),
    resendApiKey: raw.RESEND_API_KEY ?? "",
    emailFrom: raw.EMAIL_FROM ?? "",
    onVercel,
    contact: {
      supabaseUrl: (raw.SUPABASE_URL ?? "").replace(/\/+$/, ""),
      supabaseKey: raw.SUPABASE_ANON_KEY ?? "",
      provider: contactProvider,
      gmailUser: raw.GMAIL_USER ?? "",
      gmailAppPassword: (raw.GMAIL_APP_PASSWORD ?? "").replace(/\s+/g, ""), // Google shows it in groups of four
      notifyTo: raw.CONTACT_NOTIFY_TO ?? raw.GMAIL_USER ?? "",
    },
    issues,
  };
}
