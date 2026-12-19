import { z } from "zod";
import { usesAIService } from "@/lib/config";
import { aiAllowance } from "@/lib/ai/limits";
import { answerHelp } from "@/lib/ai/services/help";
import { route } from "@/lib/server";
import { getStore } from "@/lib/store";
import { requireSession } from "@/lib/session";
import { loadWorkspace } from "@/lib/services/workspace";

export const runtime = "nodejs";
export const maxDuration = 60;

const body = z.object({
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(4_000) }).strict()).min(1).max(20)
    .refine((m) => m.at(-1)!.role === "user", "the last message must be the question"),
}).strict();

// POST /api/ai/help { messages: [{ role, content }] }
// -> 200 { answer, mode: "ai" | "guide", links: [{ title, href }] }
//    The help chatbot: questions about using AdvoFlow and about this office's own records. Read-only; nothing is saved.
//    Without AI (the public demo) the answer is the best-matching section of the help guide.
export const POST = route(async (req, _ctx, { requestId, startedAt }) => {
  const session = await requireSession();
  const b = body.parse(await req.json());
  const ws = await loadWorkspace(getStore(), session);
  if (usesAIService()) await aiAllowance(session);
  const r = await answerHelp(ws, b.messages, { requestId, deadlineAt: startedAt + (maxDuration - 10) * 1000 });
  return { requestId, ...r };
});
