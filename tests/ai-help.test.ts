// The help chatbot: the guide, the office snapshot it is given, and answers through a MOCKED OpenRouter.
import { existsSync } from "node:fs";
import path from "node:path";
import { describe, it, expect, vi, beforeEach, afterAll } from "vitest";

const h = vi.hoisted(() => {
  const saved = { ...process.env };
  process.env.GEMINI_API_KEY = "";
  process.env.OPENROUTER_API_KEY = "test-openrouter-key-not-real";
  process.env.AUTH_MODE = "password";
  return { saved, fetch: vi.fn() };
});
vi.stubGlobal("fetch", h.fetch);

import { GUIDE, matchGuide } from "@/lib/help/guide";
import { answerHelp, linksIn, workspaceSnapshot } from "@/lib/ai/services/help";
import { emptyWorkspace } from "@/lib/services/workspace";
import type { Workspace } from "@/lib/types";

afterAll(() => { process.env = h.saved; vi.unstubAllGlobals(); });
beforeEach(() => h.fetch.mockReset());

const now = "2026-12-01T10:00:00.000Z";
function office(): Workspace {
  const ws = emptyWorkspace("office_a", "Rao Chambers", []);
  ws.clients.push({ id: "cl_1", name: "Meena", phone: "9876543210", email: "meena@example.test", preferredLanguage: "hi", preferredChannel: "whatsapp", notes: "private note", isDemo: false, createdAt: now, updatedAt: now });
  ws.cases.push({ id: "case_1", number: "O.S. No. 3141/2025", numberKey: "OS|3141|2025", cnr: null, title: "Meena v. Ravi", parties: { petitioner: "Meena", respondent: "Ravi" }, court: "Senior Civil Judge, Dharwad", caseType: "OS", stage: "Written statement", clientId: "cl_1", status: "active", isDemo: false, createdAt: now, updatedAt: now });
  ws.hearings.push({ id: "h_1", caseId: "case_1", date: "2026-12-22", purpose: "Written statement", status: "confirmed", sourceOrderId: null, supersededById: null, confirmedBy: "u1", confirmedAt: now, createdAt: now });
  ws.tasks.push(
    { id: "t_1", caseId: "case_1", title: "File vakalat", description: "", dueDate: "2026-12-10", priority: "high", status: "open", source: "manual", sourceOrderId: null, sourceReportId: null, dedupeKey: null, assigneeId: null, needsReschedule: null, createdBy: "u1", createdAt: now, completedAt: null },
    { id: "t_2", caseId: "case_1", title: "Collect certified copy", description: "", dueDate: null, priority: "normal", status: "done", source: "manual", sourceOrderId: null, sourceReportId: null, dedupeKey: null, assigneeId: null, needsReschedule: null, createdBy: "u1", createdAt: now, completedAt: now },
  );
  return ws;
}
const reply = (text: string) => new Response(JSON.stringify({ choices: [{ finish_reason: "stop", message: { content: text } }], usage: { prompt_tokens: 900, completion_tokens: 60 } }), { status: 200 });
const opts = { requestId: "r", deadlineAt: Date.now() + 60_000 };

describe("help guide", () => {
  it("links only to pages that exist", () => {
    for (const s of GUIDE.filter((g) => g.href)) {
      const dir = s.href === "/" ? "" : s.href!.slice(1);
      expect(existsSync(path.resolve(__dirname, "../src/app", dir, "page.tsx")), s.href!).toBe(true);
    }
  });

  it("finds the right section without AI", () => {
    expect(matchGuide("How do I record a court order?")[0].id).toMatch(/upload|review/);
    expect(matchGuide("export my data")[0].id).toBe("settings");
    expect(matchGuide("change my password")[0].id).toBe("account");
    expect(matchGuide("how do clients get updates in Tamil")[0].id).toBe("clients");
    expect(matchGuide("What can you help me with?")[0].id).toBe("saathi");
    expect(matchGuide("???")).toEqual([]);
  });
});

describe("office snapshot", () => {
  it("lists cases, hearings and tasks with overdue flags, but no contact details or notes", () => {
    const s = workspaceSnapshot(office(), "2026-12-19");
    expect(s).toContain("O.S. No. 3141/2025: Meena v. Ravi");
    expect(s).toContain("next hearing: 22 Dec 2026");
    expect(s).toContain("File vakalat | case O.S. No. 3141/2025 | due: 10 Dec 2026 (OVERDUE)");
    expect(s).toContain("1 open tasks (1 overdue");
    expect(s).toContain("Completed tasks: 1.");
    expect(s).toContain("page: /cases/case_1");
    expect(s).toContain("Meena | prefers Hindi");
    expect(s).not.toContain("9876543210");
    expect(s).not.toContain("meena@example.test");
    expect(s).not.toContain("private note");
  });
});

describe("answers", () => {
  it("sends the guide and the office records, and returns the answer with links to real pages only", async () => {
    h.fetch.mockResolvedValueOnce(reply("You have 1 overdue task: File vakalat (due 10-12-2026). Open /tasks or the case at /cases/case_1. Also see /nowhere and /cases/other."));
    const r = await answerHelp(office(), [{ role: "user", content: "Which tasks are overdue?" }], opts);
    expect(r.mode).toBe("ai");
    expect(r.answer).toContain("File vakalat");
    expect(r.links).toEqual([{ title: "Tasks", href: "/tasks" }, { title: "O.S. No. 3141/2025", href: "/cases/case_1" }]);
    const sent = JSON.parse(h.fetch.mock.calls[0][1].body);
    const all = JSON.stringify(sent.messages);
    expect(all).toContain("HELP GUIDE");
    expect(all).toContain("Recording a court order");
    expect(all).toContain("File vakalat");
    expect(all).toContain("Which tasks are overdue?");
    expect(all).not.toContain("9876543210");
  });

  it("keeps the conversation for follow-up questions", async () => {
    h.fetch.mockResolvedValueOnce(reply("Its next hearing is on 22-12-2026."));
    await answerHelp(office(), [
      { role: "user", content: "Tell me about Meena's case" },
      { role: "assistant", content: "O.S. No. 3141/2025 is at the written statement stage." },
      { role: "user", content: "When is its next hearing?" },
    ], opts);
    const all = JSON.stringify(JSON.parse(h.fetch.mock.calls[0][1].body).messages);
    expect(all).toContain("Tell me about Meena's case");
    expect(all).toContain("When is its next hearing?");
  });

  it("answers from the guide when the AI key is rejected, instead of showing an error", async () => {
    h.fetch.mockResolvedValue(new Response(JSON.stringify({ error: { code: 401, message: "No auth credentials found" } }), { status: 401 }));
    const r = await answerHelp(office(), [{ role: "user", content: "How do I change my password?" }], opts);
    expect(r.mode).toBe("guide");
    expect(r.answer).toContain("AI is unavailable right now");
    expect(r.links.map((l) => l.href)).toContain("/profile");
  });

  it("ignores links to pages the app does not have", () => {
    expect(linksIn("Go to /reports, /cases/case_1, /admin and https://x.test/tasks", office())).toEqual([{ title: "Reports", href: "/reports" }, { title: "O.S. No. 3141/2025", href: "/cases/case_1" }]);
  });
});
