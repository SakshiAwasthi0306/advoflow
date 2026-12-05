import { pageData } from "@/lib/server";
import { config, usesAssistant } from "@/lib/config";
import { Notice, PageHeader } from "@/components/ui";
import { AskChat } from "@/components/ask-chat";

export const metadata = { title: "Ask" };

export default async function AskPage() {
  await pageData(); // signed-in only
  const name = config.pinecone.assistant;
  return (
    <>
      <PageHeader eyebrow="Orders & research" title={`Ask ${name}`} subtitle="Question the documents uploaded to your Pinecone Assistant and get answers with their sources." />
      {usesAssistant() ? (
        <div className="space-y-3">
          <AskChat assistantName={name} />
          <p className="hint">Your question and this conversation are sent to Pinecone to answer it; nothing is saved in AdvoFlow. Avoid pasting confidential client details, and check each answer against its source before relying on it.</p>
        </div>
      ) : (
        <Notice tone="warn" title="Ask is not connected on this server">
          {config.pinecone.key ? "The Pinecone Assistant is turned off on the public demo." : "Set PINECONE_API_KEY (and PINECONE_ASSISTANT if it is not called mimi) in the server's environment, then redeploy."}
        </Notice>
      )}
    </>
  );
}
