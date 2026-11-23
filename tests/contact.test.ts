// Website contact form: validation, the Supabase insert (MOCKED; RLS means insert-only, no row returned), the owner
// notification and the automatic reply (MOCKED Gmail SMTP), escaping, and the public API route.
import { describe, it, expect, vi, beforeEach, afterAll } from "vitest";

const h = vi.hoisted(() => {
  const saved = { ...process.env };
  process.env.SUPABASE_URL = "https://testproject.supabase.co";
  process.env.SUPABASE_ANON_KEY = "sb_publishable_test_not_real";
  process.env.GMAIL_USER = "owner@example.test";
  process.env.GMAIL_APP_PASSWORD = "abcd efgh ijkl mnop";
  process.env.CONTACT_NOTIFY_TO = "owner@example.test";
  return { saved, fetch: vi.fn(), sendMail: vi.fn() };
});
vi.stubGlobal("fetch", h.fetch);
// The route module imports the session helpers, which use React's server-only cache(); a pass-through is enough here.
vi.mock("react", async (orig) => ({ ...(await orig<typeof import("react")>()), cache: <T,>(fn: T) => fn }));
vi.mock("nodemailer", () => ({ createTransport: vi.fn(() => ({ sendMail: h.sendMail })), default: { createTransport: vi.fn(() => ({ sendMail: h.sendMail })) } }));

import { acknowledgementEmail, contactSchema, ownerEmail, saveEnquiry, sendEnquiryEmails } from "@/lib/contact";
import { parseEnv } from "@/lib/env";
import { POST } from "@/app/api/contact/route";

afterAll(() => { process.env = h.saved; vi.unstubAllGlobals(); });
beforeEach(() => { h.fetch.mockReset(); h.sendMail.mockReset(); });

const good = { name: "Priya Menon", email: "Priya@Example.test", phone: "+91 98450 00000", organisation: "Menon & Associates", role: "advocate", message: "Can AdvoFlow read certified copies from the City Civil Court?", consent: true, website: "" };

describe("contact form validation", () => {
  it("accepts a normal enquiry and normalises the email", () => {
    const r = contactSchema.parse(good);
    expect(r.email).toBe("priya@example.test");
    expect(r.consent).toBe(true);
  });
  it("needs consent, a real email and a real message", () => {
    expect(contactSchema.safeParse({ ...good, consent: false }).success).toBe(false);
    expect(contactSchema.safeParse({ ...good, email: "not-an-email" }).success).toBe(false);
    expect(contactSchema.safeParse({ ...good, message: "hi" }).success).toBe(false);
    expect(contactSchema.safeParse({ ...good, message: "x".repeat(4001) }).success).toBe(false);
  });
  it("strips line breaks from one-line fields so they cannot inject email headers", () => {
    expect(contactSchema.parse({ ...good, name: "Priya\r\nBcc: victim@example.test" }).name).toBe("Priya Bcc: victim@example.test");
  });
  it("rejects unknown roles", () => {
    expect(contactSchema.safeParse({ ...good, role: "admin" }).success).toBe(false);
  });
});

describe("saving to Supabase", () => {
  it("inserts one row with the public key and asks for nothing back (RLS allows insert only)", async () => {
    h.fetch.mockResolvedValueOnce(new Response(null, { status: 201 }));
    await saveEnquiry(contactSchema.parse(good), "req-1");
    const [url, init] = h.fetch.mock.calls[0];
    expect(url).toBe("https://testproject.supabase.co/rest/v1/contact_messages");
    expect(init.headers.Prefer).toBe("return=minimal");
    expect(init.headers.apikey).toBe("sb_publishable_test_not_real");
    const row = JSON.parse(init.body);
    expect(row).toMatchObject({ name: "Priya Menon", email: "priya@example.test", role: "advocate", consent: true, source: "advoflow-website" });
    expect(row).not.toHaveProperty("website");
  });
  it("reports a failed insert (for example blocked by RLS) without echoing the row", async () => {
    h.fetch.mockResolvedValueOnce(new Response(JSON.stringify({ code: "42501", message: "new row violates row-level security policy" }), { status: 401 }));
    await expect(saveEnquiry(contactSchema.parse(good), "req-2")).rejects.toThrow("could not be saved");
  });
});

describe("emails", () => {
  it("escapes the visitor's text in HTML and sets Reply-To on the owner's copy", async () => {
    h.sendMail.mockResolvedValue({});
    const evil = contactSchema.parse({ ...good, message: "<script>alert(1)</script> please call" });
    expect(ownerEmail(evil).html).not.toContain("<script>");
    expect(ownerEmail(evil).html).toContain("&lt;script&gt;");
    expect(acknowledgementEmail(evil).html).not.toContain("<script>");
    const out = await sendEnquiryEmails(evil, "req-3");
    expect(out).toEqual({ owner: true, reply: true });
    const [owner, reply] = h.sendMail.mock.calls.map((c) => c[0]);
    expect(owner.to).toBe("owner@example.test");
    expect(owner.replyTo).toBe("priya@example.test");
    expect(reply.to).toBe("priya@example.test");
    expect(reply.subject).toMatch(/received your message/i);
  });
  it("still reports success for the other email when one fails", async () => {
    h.sendMail.mockRejectedValueOnce(new Error("SMTP down")).mockResolvedValueOnce({});
    const out = await sendEnquiryEmails(contactSchema.parse(good), "req-4");
    expect(out.owner !== out.reply).toBe(true);
  });
});

describe("POST /api/contact", () => {
  const req = (body: unknown, ip = "203.0.113.7") => new Request("http://localhost/api/contact", { method: "POST", headers: { "Content-Type": "application/json", "x-forwarded-for": ip }, body: JSON.stringify(body) });

  it("saves the row, sends both emails and answers ok", async () => {
    h.fetch.mockResolvedValueOnce(new Response(null, { status: 201 }));
    h.sendMail.mockResolvedValue({});
    const res = await POST(req(good, "203.0.113.10"), {});
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, emailed: { owner: true, reply: true } });
    expect(h.sendMail).toHaveBeenCalledTimes(2);
  });
  it("answers 400 with a readable message for a bad form", async () => {
    const res = await POST(req({ ...good, email: "nope" }, "203.0.113.11"), {});
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/valid email/i);
  });
  it("quietly drops honeypot submissions: nothing saved, nothing sent", async () => {
    const res = await POST(req({ ...good, website: "http://spam.example" }, "203.0.113.12"), {});
    expect(res.status).toBe(200);
    expect(h.fetch).not.toHaveBeenCalled();
    expect(h.sendMail).not.toHaveBeenCalled();
  });
  it("answers 502 and sends no email when the row cannot be saved", async () => {
    h.fetch.mockResolvedValueOnce(new Response("{}", { status: 500 }));
    const res = await POST(req(good, "203.0.113.13"), {});
    expect(res.status).toBe(502);
    expect(h.sendMail).not.toHaveBeenCalled();
  });
  it("rate limits repeated submissions from one address", async () => {
    h.fetch.mockResolvedValue(new Response(null, { status: 201 }));
    h.sendMail.mockResolvedValue({});
    const codes = [];
    for (let i = 0; i < 6; i++) codes.push((await POST(req(good, "203.0.113.99"), {})).status);
    expect(codes.slice(0, 5).every((c) => c === 200)).toBe(true);
    expect(codes[5]).toBe(429);
  });
});

describe("configuration", () => {
  it("picks Gmail when both Gmail settings are present and strips spaces from the app password", () => {
    const env = parseEnv({ GMAIL_USER: "a@example.test", GMAIL_APP_PASSWORD: "abcd efgh ijkl mnop", SUPABASE_URL: "https://x.supabase.co", SUPABASE_ANON_KEY: "k" });
    expect(env.contact.provider).toBe("gmail");
    expect(env.contact.gmailAppPassword).toBe("abcdefghijklmnop");
    expect(env.contact.notifyTo).toBe("a@example.test");
  });
  it("flags half-configured Supabase settings by name only", () => {
    const env = parseEnv({ SUPABASE_URL: "https://x.supabase.co" });
    expect(env.issues.some((i) => i.variable === "SUPABASE_ANON_KEY")).toBe(true);
    expect(JSON.stringify(env.issues)).not.toContain("x.supabase.co");
  });
});
