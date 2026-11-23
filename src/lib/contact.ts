import "server-only";
import nodemailer from "nodemailer";
import { z } from "zod";
import { config } from "./config";
import { logger } from "./logger";
import { limitKey } from "./rate-limit";

// Website contact form (/welcome). Each enquiry is:
//   1. saved as a new row in Supabase table public.contact_messages (supabase/contact_messages.sql). Row-Level
//      Security is on and the website's key may only INSERT: it can never read, change or delete enquiries.
//   2. emailed to the owner (CONTACT_NOTIFY_TO), with Reply-To set to the visitor, and
//   3. acknowledged by an automatic reply to the visitor.
// Email goes through Gmail (app password, SMTP) or Resend (verified domain). Logs never contain the visitor's
// name, address or message: only a short hash of the address.

const oneLine = (max: number) => z.string().trim().max(max).transform((s) => s.replace(/[\r\n\t]+/g, " "));

export const contactSchema = z.object({
  name: oneLine(120).pipe(z.string().min(2, "Please enter your name.")),
  email: z.string().trim().toLowerCase().max(254).email("Please enter a valid email address."),
  phone: oneLine(20).refine((s) => s === "" || /^[+\d][\d\s-]{6,18}$/.test(s), "Please enter a valid phone number, or leave it blank.").optional().default(""),
  organisation: oneLine(160).optional().default(""),
  role: z.enum(["advocate", "law_firm", "clerk", "student", "other"]).optional().default("advocate"),
  message: z.string().trim().min(10, "Please write a little more (at least 10 characters).").max(4000, "Please keep your message under 4,000 characters."),
  consent: z.literal(true, { errorMap: () => ({ message: "Please agree to be contacted about your enquiry." }) }),
  website: z.string().max(200).optional().default(""), // honeypot: real people never see or fill this field
});
export type ContactInput = z.infer<typeof contactSchema>;

export const ROLE_LABEL: Record<ContactInput["role"], string> = { advocate: "Advocate", law_firm: "Law firm", clerk: "Clerk / office staff", student: "Law student", other: "Other" };

export class ContactUnavailableError extends Error {}

/** Insert one row. RLS allows the website's key to insert only, so we ask for no row back (return=minimal). */
export async function saveEnquiry(input: ContactInput, requestId: string): Promise<void> {
  const { supabaseUrl, supabaseKey } = config.contact;
  if (!supabaseUrl || !supabaseKey) throw new ContactUnavailableError("The contact form is not connected yet.");
  const res = await fetch(`${supabaseUrl}/rest/v1/contact_messages`, {
    method: "POST",
    headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}`, "Content-Type": "application/json", Prefer: "return=minimal" },
    body: JSON.stringify({
      name: input.name, email: input.email, phone: input.phone || null, organisation: input.organisation || null,
      role: input.role, message: input.message, consent: input.consent, source: "advoflow-website",
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    // PostgREST error codes only (e.g. 42501 = blocked by RLS, 42P01 = table missing); never the row itself.
    const detail = (await res.json().catch(() => ({}))) as { code?: string; message?: string };
    logger.error("contact.save_failed", { requestId, status: res.status, code: detail.code, reason: detail.message?.slice(0, 160) });
    throw new Error("Your message could not be saved.");
  }
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function frame(title: string, body: string) {
  return `<!doctype html><html><body style="margin:0;background:#f5f7fa;font-family:Arial,Helvetica,sans-serif;color:#102034">
<div style="max-width:560px;margin:0 auto;padding:24px">
<div style="background:#0a2540;color:#fff;border-radius:12px 12px 0 0;padding:18px 22px;font-size:18px;font-weight:bold">AdvoFlow</div>
<div style="background:#fff;border:1px solid #dce4ee;border-top:0;border-radius:0 0 12px 12px;padding:22px">
<h1 style="font-size:18px;margin:0 0 12px">${esc(title)}</h1>${body}</div>
<p style="font-size:12px;color:#58687a;margin:14px 4px">AdvoFlow · court diary, order review and legal research for advocates in India</p></div></body></html>`;
}

export function ownerEmail(i: ContactInput) {
  const rows: [string, string][] = [["Name", i.name], ["Email", i.email], ["Phone", i.phone || "not given"], ["Organisation", i.organisation || "not given"], ["Role", ROLE_LABEL[i.role]]];
  return {
    subject: `New AdvoFlow enquiry from ${i.name}`,
    text: `New enquiry from the AdvoFlow website.\n\n${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\nMessage:\n${i.message}\n\nReply to this email to answer ${i.name} directly. The enquiry is also saved in Supabase (contact_messages).`,
    html: frame("New enquiry from the website", `<table style="border-collapse:collapse;font-size:14px;margin-bottom:14px">${rows.map(([k, v]) => `<tr><td style="padding:4px 14px 4px 0;color:#58687a">${k}</td><td style="padding:4px 0">${esc(v)}</td></tr>`).join("")}</table>
<div style="background:#f5f7fa;border-radius:8px;padding:12px 14px;font-size:14px;white-space:pre-wrap">${esc(i.message)}</div>
<p style="font-size:13px;color:#58687a;margin-top:14px">Reply to this email to answer ${esc(i.name)} directly. The enquiry is also saved in Supabase.</p>`),
  };
}

export function acknowledgementEmail(i: ContactInput) {
  const first = i.name.split(/\s+/)[0];
  return {
    subject: "We received your message · AdvoFlow",
    text: `Dear ${first},\n\nThank you for writing to AdvoFlow. We have received your message and will reply within two working days.\n\nYour message:\n${i.message}\n\nYou can try AdvoFlow straight away with fictional sample cases: https://advoflow-phi.vercel.app\n\nThis is an automatic acknowledgement; you do not need to reply.\n\nAdvoFlow`,
    html: frame(`Thank you, ${first}`, `<p style="font-size:14px;line-height:1.6;margin:0 0 12px">We have received your message and will reply within <b>two working days</b>.</p>
<p style="font-size:13px;color:#58687a;margin:0 0 6px">Your message</p>
<div style="background:#f5f7fa;border-radius:8px;padding:12px 14px;font-size:14px;white-space:pre-wrap;margin-bottom:16px">${esc(i.message)}</div>
<p style="font-size:14px;line-height:1.6;margin:0 0 16px">While you wait, you can try AdvoFlow with fictional sample cases:</p>
<a href="https://advoflow-phi.vercel.app" style="display:inline-block;background:#0a2540;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px;font-size:14px;font-weight:bold">Open the demo</a>
<p style="font-size:12px;color:#58687a;margin-top:18px">This is an automatic acknowledgement; you do not need to reply.</p>`),
  };
}

type Mail = { to: string; subject: string; text: string; html: string; replyTo?: string };

async function send(mail: Mail): Promise<void> {
  const c = config.contact;
  if (c.provider === "gmail") {
    const transport = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: c.gmailUser, pass: c.gmailAppPassword }, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 15_000 });
    await transport.sendMail({ from: { name: "AdvoFlow", address: c.gmailUser }, to: mail.to, replyTo: mail.replyTo, subject: mail.subject, text: mail.text, html: mail.html });
    return;
  }
  if (c.provider === "resend") {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${config.resendApiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: config.emailFrom, to: [mail.to], reply_to: mail.replyTo, subject: mail.subject, text: mail.text, html: mail.html }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Resend answered ${res.status}`);
    return;
  }
  throw new ContactUnavailableError("Email is not configured.");
}

/** Both emails are attempted independently; the enquiry is already saved, so a failed email is logged, not fatal. */
export async function sendEnquiryEmails(i: ContactInput, requestId: string): Promise<{ owner: boolean; reply: boolean }> {
  const who = limitKey("contact", i.email);
  const out = { owner: false, reply: false };
  const owner = config.contact.notifyTo;
  const [a, b] = await Promise.allSettled([
    owner ? send({ to: owner, replyTo: i.email, ...ownerEmail(i) }) : Promise.reject(new Error("CONTACT_NOTIFY_TO is not set")),
    send({ to: i.email, ...acknowledgementEmail(i) }),
  ]);
  out.owner = a.status === "fulfilled";
  out.reply = b.status === "fulfilled";
  for (const [kind, r] of [["owner", a], ["reply", b]] as const) {
    if (r.status === "rejected") logger.error("contact.email_failed", { requestId, kind, provider: config.contact.provider, to: kind === "reply" ? who : "owner", reason: String((r.reason as Error)?.message ?? r.reason).slice(0, 160) });
  }
  logger.info("contact.received", { requestId, from: who, ownerEmailed: out.owner, replied: out.reply });
  return out;
}
