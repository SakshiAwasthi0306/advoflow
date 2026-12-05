import "server-only";
import { Pinecone, Errors, type Assistant } from "@pinecone-database/pinecone";
import { config, usesAssistant } from "../config";
import { logger } from "../logger";
import { AIError } from "./errors";

// The Ask page: questions answered by a Pinecone Assistant (PINECONE_ASSISTANT, default "mimi") from the documents
// uploaded to it in the Pinecone console. Answers are streamed with citations to those files. Nothing is saved here;
// the question and the conversation so far go to Pinecone only.

export interface AskMessage { role: "user" | "assistant"; content: string }
export interface AskReference { file: string; pages: number[] }
export type AskEvent =
  | { type: "text"; text: string }
  | { type: "citation"; position: number; references: AskReference[] }
  | { type: "end"; finishReason: string };

let cached: Assistant | null = null;
function assistant() {
  if (!usesAssistant()) throw new AIError("not_configured", "pinecone_key_missing");
  cached ??= new Pinecone({ apiKey: config.pinecone.key }).assistant({ name: config.pinecone.assistant, ...(config.pinecone.host ? { host: config.pinecone.host } : {}) });
  return cached;
}

/** Map Pinecone's errors to the AI errors the API already turns into safe messages; details stay in the log. */
function mapError(e: unknown): AIError {
  if (e instanceof AIError) return e;
  if (e instanceof Errors.PineconeAuthorizationError) return new AIError("invalid_key", "pinecone_auth");
  if (e instanceof Errors.PineconeNotFoundError) return new AIError("model_not_found", "pinecone_assistant_not_found");
  if (e instanceof Errors.PineconePaymentRequiredError) return new AIError("quota", "pinecone_payment_required");
  if (e instanceof Errors.PineconeBadRequestError || e instanceof Errors.PineconePayloadTooLargeError) return new AIError("bad_request", "pinecone_bad_request");
  if (e instanceof Errors.PineconeTimeoutError) return new AIError("timeout", "pinecone_timeout");
  if (e instanceof Error && /429|rate|quota/i.test(e.message)) return new AIError("quota", "pinecone_rate_limited");
  logger.warn("ai.assistant_unexpected_error", { name: e instanceof Error ? e.name : typeof e, message: e instanceof Error ? e.message.slice(0, 200) : "" });
  return new AIError("unavailable", e instanceof Error ? e.name : "pinecone_error");
}

/** Start a streamed answer. Resolves once Pinecone has accepted the request, so setup errors reach the route as HTTP errors. */
export async function askAssistant(messages: AskMessage[], meta: { requestId: string }): Promise<AsyncIterable<AskEvent>> {
  const startedAt = Date.now();
  let stream;
  try {
    stream = await assistant().chatStream({ messages, includeHighlights: false });
  } catch (e) {
    throw mapError(e);
  }
  return (async function* () {
    let chars = 0;
    try {
      for await (const chunk of stream) {
        if (chunk.type === "content_chunk") {
          chars += chunk.delta.content.length;
          yield { type: "text", text: chunk.delta.content };
        } else if (chunk.type === "citation") {
          yield {
            type: "citation",
            position: chunk.citation.position,
            references: chunk.citation.references.map((r) => ({ file: r.file?.name ?? "Document", pages: r.pages ?? [] })),
          };
        } else if (chunk.type === "message_end") {
          logger.info("ai.assistant_answer", { requestId: meta.requestId, ms: Date.now() - startedAt, chars, usageIn: chunk.usage?.promptTokens, usageOut: chunk.usage?.completionTokens });
          yield { type: "end", finishReason: chunk.finishReason };
        }
      }
    } catch (e) {
      throw mapError(e);
    }
  })();
}
