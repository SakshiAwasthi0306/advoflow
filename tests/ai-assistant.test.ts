// The Ask page's Pinecone Assistant service with a MOCKED Pinecone SDK (no network, no real key).
import { describe, it, expect, vi, beforeEach, afterAll } from "vitest";

const h = vi.hoisted(() => {
  const saved = { key: process.env.PINECONE_API_KEY, mode: process.env.AUTH_MODE };
  process.env.PINECONE_API_KEY = "test-key-not-real";
  process.env.AUTH_MODE = "password";
  return { saved, chatStream: vi.fn(), names: [] as string[] };
});
vi.mock("@pinecone-database/pinecone", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@pinecone-database/pinecone")>();
  return { ...actual, Pinecone: class { assistant(o: { name: string }) { h.names.push(o.name); return { chatStream: h.chatStream }; } } };
});

import { Errors } from "@pinecone-database/pinecone";
import { askAssistant, type AskEvent } from "@/lib/ai/assistant";
import { AIError } from "@/lib/ai/errors";
import { usesAssistant } from "@/lib/config";

afterAll(() => {
  process.env.PINECONE_API_KEY = h.saved.key;
  process.env.AUTH_MODE = h.saved.mode;
});

async function* chunks(items: unknown[], failWith?: Error) {
  for (const i of items) yield i;
  if (failWith) throw failWith;
}
async function collect(it: AsyncIterable<AskEvent>) {
  const out: AskEvent[] = [];
  for await (const e of it) out.push(e);
  return out;
}
const base = { id: "x", model: "m" };

describe("Pinecone Assistant (Ask)", () => {
  beforeEach(() => h.chatStream.mockReset());

  it("is enabled when a key is set and uses the default assistant name", async () => {
    expect(usesAssistant()).toBe(true);
    h.chatStream.mockResolvedValueOnce(chunks([]));
    await collect(await askAssistant([{ role: "user", content: "hi" }], { requestId: "r" }));
    expect(h.names).toContain("mimi");
  });

  it("streams text, citations with file names and pages, and the end", async () => {
    h.chatStream.mockResolvedValueOnce(chunks([
      { ...base, type: "message_start", role: "assistant" },
      { ...base, type: "content_chunk", delta: { content: "Order IX " } },
      { ...base, type: "content_chunk", delta: { content: "Rule 6 applies." } },
      { ...base, type: "citation", citation: { position: 24, references: [{ file: { name: "cpc-notes.pdf" }, pages: [3, 4] }, { pages: [] }] } },
      { ...base, type: "message_end", finishReason: "stop", usage: { promptTokens: 10, completionTokens: 5 } },
    ]));
    const messages = [{ role: "user" as const, content: "What applies?" }];
    const events = await collect(await askAssistant(messages, { requestId: "r" }));
    expect(h.chatStream).toHaveBeenCalledWith({ messages, includeHighlights: false });
    expect(events).toEqual([
      { type: "text", text: "Order IX " },
      { type: "text", text: "Rule 6 applies." },
      { type: "citation", position: 24, references: [{ file: "cpc-notes.pdf", pages: [3, 4] }, { file: "Document", pages: [] }] },
      { type: "end", finishReason: "stop" },
    ]);
  });

  it("maps setup errors to safe AI errors", async () => {
    h.chatStream.mockRejectedValueOnce(new Errors.PineconeAuthorizationError({ status: 401, body: "bad key sk-secret" }));
    const e1 = await askAssistant([{ role: "user", content: "q" }], { requestId: "r" }).catch((e) => e);
    expect(e1).toBeInstanceOf(AIError);
    expect(e1.kind).toBe("invalid_key");
    expect(e1.message).not.toContain("sk-secret");

    h.chatStream.mockRejectedValueOnce(new Errors.PineconeNotFoundError({ status: 404 }));
    expect((await askAssistant([{ role: "user", content: "q" }], { requestId: "r" }).catch((e) => e)).kind).toBe("model_not_found");
  });

  it("maps a failure mid-answer after the text so far", async () => {
    h.chatStream.mockResolvedValueOnce(chunks([{ ...base, type: "content_chunk", delta: { content: "Partial" } }], new Errors.PineconeUnavailableError({ status: 503 })));
    const seen: AskEvent[] = [];
    const err = await (async () => { for await (const e of await askAssistant([{ role: "user", content: "q" }], { requestId: "r" })) seen.push(e); })().catch((e) => e);
    expect(seen).toEqual([{ type: "text", text: "Partial" }]);
    expect(err).toBeInstanceOf(AIError);
    expect(err.kind).toBe("unavailable");
  });
});
