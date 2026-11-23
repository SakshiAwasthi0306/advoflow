// Connect the website contact form (Supabase + Gmail) without any secret appearing on screen, in shell history,
// in logs or in a chat.
//   npm run contact:setup        (run it in the Terminal app; secrets are typed with hidden input)
// Saves the five settings to both Vercel projects (advoflow-app and the advoflow demo) for Production, and to
// .env.local (git-ignored, readable by you only) for local testing. Then redeploy for them to take effect.
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";

const TEAM = "team_p0uuac7KZlDw2Ytiroq878Z4";
const PROJECTS = [
  { name: "advoflow-app", id: "prj_F7tNArENJFeiQ2V1OCjD6iSPfyB7" },
  { name: "advoflow (demo)", id: "prj_OeX6swf0s2IqnpsXZHnDYipj3y3l" },
];

function ask(prompt: string, hidden = false): Promise<string> {
  return new Promise((resolve) => {
    if (!process.stdin.isTTY) {
      console.error("Run this in the Terminal app (it needs to read your typing). It cannot run inside the chat box.");
      process.exit(2);
    }
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const out = rl as unknown as { _writeToOutput: (s: string) => void; output: NodeJS.WriteStream };
    let muted = false;
    out._writeToOutput = (s: string) => { if (!muted) out.output.write(s); };
    rl.question(prompt, (answer) => { rl.close(); if (hidden) process.stdout.write("\n"); resolve(answer.trim()); });
    muted = hidden;
  });
}

function fail(msg: string): never {
  console.error(`${msg} Nothing was saved.`);
  process.exit(1);
}

async function main() {
  console.log("\nAdvoFlow contact form setup. Secret values stay hidden while you paste them.\n");
  const url = (await ask("1/5  Supabase Project URL (Settings → API, looks like https://abcd.supabase.co): ")).replace(/\/+$/, "");
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)) fail("That is not a Supabase project URL.");
  const key = await ask("2/5  Supabase anon / publishable key (hidden): ", true);
  if (!/^(eyJ[\w-]+\.[\w-]+\.[\w-]+|sb_publishable_[\w-]{10,})$/.test(key)) fail("That does not look like the anon or publishable key (starts with eyJ… or sb_publishable_…). Do NOT use the service_role / secret key.");
  const gmail = (await ask("3/5  Gmail address that sends the emails: ")).toLowerCase();
  if (!/^[^\s@]+@(gmail|googlemail)\.com$/.test(gmail) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(gmail)) fail("That is not an email address.");
  const appPassword = (await ask("4/5  Gmail app password, 16 letters (hidden): ", true)).replace(/\s+/g, "");
  if (!/^[a-z]{16}$/i.test(appPassword)) fail("A Gmail app password is 16 letters (spaces are fine). Your normal Gmail password will not work.");
  const notify = ((await ask(`5/5  Where should new enquiries be emailed? [Enter = ${gmail}]: `)) || gmail).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(notify)) fail("That is not an email address.");

  const vars: Record<string, string> = { SUPABASE_URL: url, SUPABASE_ANON_KEY: key, CONTACT_EMAIL_PROVIDER: "gmail", GMAIL_USER: gmail, GMAIL_APP_PASSWORD: appPassword, CONTACT_NOTIFY_TO: notify };

  for (const p of PROJECTS) {
    process.stdout.write(`Saving to Vercel project ${p.name}… `);
    const env = { ...process.env, VERCEL_ORG_ID: TEAM, VERCEL_PROJECT_ID: p.id };
    for (const [name, value] of Object.entries(vars)) {
      spawnSync("npx", ["--yes", "vercel", "env", "rm", name, "production", "--yes"], { env, stdio: "ignore" });
      const r = spawnSync("npx", ["--yes", "vercel", "env", "add", name, "production"], { env, input: value, stdio: ["pipe", "ignore", "pipe"] });
      if (r.status !== 0) fail(`\nVercel did not accept ${name}${r.stderr ? ` (${String(r.stderr).split("\n").find((l) => /error/i.test(l))?.trim() ?? "see vercel login"})` : ""}.`);
    }
    console.log("done");
  }

  const FILE = ".env.local";
  const keep = existsSync(FILE) ? readFileSync(FILE, "utf8").split("\n").filter((l) => !Object.keys(vars).some((k) => l.startsWith(`${k}=`))) : [];
  while (keep.length && keep[keep.length - 1] === "") keep.pop();
  writeFileSync(FILE, [...keep, ...Object.entries(vars).map(([k, v]) => `${k}=${v}`), ""].join("\n"), { mode: 0o600 });
  chmodSync(FILE, 0o600);
  console.log(`Saved to ${FILE} as well (git-ignored).\n\nAll set. Now tell Claude "done" so it can redeploy and test.`);
}
void main();
