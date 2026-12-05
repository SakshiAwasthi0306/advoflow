import { z } from "zod";
import { askAssistant, type AskEvent } from "@/lib/ai/assistant";
import { AIError } from "@/lib/ai/errors";
import { aiAllowance } from "@/lib/ai/limits";
import { logger } from "@/lib/logger";
import { route } from "@/lib/server";
import { requireSession } from "@/lib/session";

export const runtime = "nodejs";
export const maxDuration = 60;

const body = z.object({
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(4_000) }).strict()).min(1).max(20)
    .refine((m) => m.at(-1)!.role === "user", "the last message must be the question"),
}).strict();

// POST /api/ai/ask { messages: [{ role, content }] }
// -> 200 application/x-ndjson, one event per line: { type: "text", text } | { type: "citation", position, references }
//    | { type: "end", finishReason } | { type: "error", error } (a failure after the answer has started).
//    Errors before the answer starts use the usual JSON error shape. Nothing is saved.
export const POST = route(async (req, _ctx, { requestId }) => {
  const session = await requireSession();
  const b = body.parse(await req.json());
  await aiAllowance(session);
  const events = await askAssistant(b.messages, { requestId });
  const enc = new TextEncoder();
  const line = (e: AskEvent | { type: "error"; error: string }) => enc.encode(JSON.stringify(e) + "\n");
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const e of events) controller.enqueue(line(e));
      } catch (e) {
        const err = e instanceof AIError ? e : new AIError("unavailable");
        logger.warn("ai.request_failed", { requestId, path: "/api/ai/ask", kind: err.kind, code: err.detail });
        controller.enqueue(line({ type: "error", error: err.message }));
      }
      controller.close();
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "x-request-id": requestId } });
});
