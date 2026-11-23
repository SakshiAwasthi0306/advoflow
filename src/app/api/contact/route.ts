import { route } from "@/lib/server";
import { hitLimit } from "@/lib/rate-limit";
import { ValidationError } from "@/lib/services/workspace";
import { contactSchema, saveEnquiry, sendEnquiryEmails, ContactUnavailableError } from "@/lib/contact";
import { errorJson } from "@/lib/http";

export const runtime = "nodejs";
export const maxDuration = 30;

// Public: the website's contact form. No sign-in, so it is rate limited per network address (hashed) and has a
// honeypot field for bots. Saving the row is what matters; emails are best effort and reported back.
export const POST = route(async (req, _ctx, { requestId }) => {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  await hitLimit("contact", ip, 5, 10 * 60);
  const body = await req.json().catch(() => null);
  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) throw new ValidationError(parsed.error.issues[0]?.message ?? "Please check the form.");
  const input = parsed.data;
  if (input.website) return { ok: true, emailed: { owner: false, reply: false } }; // a bot filled the hidden field: accept quietly, keep nothing
  try {
    await saveEnquiry(input, requestId);
  } catch (e) {
    if (e instanceof ContactUnavailableError) return errorJson(503, "SERVICE_UNAVAILABLE", "The contact form is not connected yet. Please try again later.", requestId);
    return errorJson(502, "SERVICE_UNAVAILABLE", "Your message could not be saved. Please try again in a minute.", requestId);
  }
  const emailed = await sendEnquiryEmails(input, requestId);
  return { ok: true, emailed };
});
