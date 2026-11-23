# Website contact form

The public landing page is `/welcome` (signed-out visitors to `/` are sent there). Its contact form posts to
`POST /api/contact`, which:

1. validates the form (name, email, optional phone and chambers, role, message, consent) and drops bot
   submissions that fill the hidden "website" field;
2. limits each network address to 5 messages per 10 minutes;
3. **saves a new row** in Supabase table `public.contact_messages`;
4. **emails the owner** (`CONTACT_NOTIFY_TO`), with Reply-To set to the visitor, and
5. **sends the visitor an automatic acknowledgement**.

If the row cannot be saved, no email is sent and the visitor sees an error. If the row is saved but an email
fails, the visitor still gets a success message (the enquiry is not lost) and the failure is logged.

## Row-Level Security

`supabase/contact_messages.sql` creates the table with RLS enabled and a single policy: the public (anon /
publishable) key may **INSERT** a consented, new enquiry. It has no SELECT, UPDATE or DELETE rights, so the key in
the website can never be used to read enquiries. The insert asks for no row back (`Prefer: return=minimal`),
because the website is not allowed to read what it wrote. You read enquiries in the Supabase dashboard
(Table Editor → contact_messages). Never put the `service_role` / secret key in the website.

## Setup (once)

1. **Supabase**: create a project at supabase.com → SQL Editor → New query → paste
   `supabase/contact_messages.sql` → Run. Then Project Settings → API (or API Keys) and note the Project URL and
   the anon / publishable key.
2. **Gmail app password**: Google Account → Security → turn on 2-Step Verification → search "App passwords" →
   create one named "AdvoFlow". Google shows 16 letters once.
3. In the Terminal app, in this folder: `npm run contact:setup`. It asks for the five values (secrets hidden) and
   saves them to both Vercel projects and to `.env.local`.
4. Redeploy (push to `main`, or `vercel --prod`).

| Variable | What it is |
| --- | --- |
| `SUPABASE_URL` | `https://<project>.supabase.co` |
| `SUPABASE_ANON_KEY` | anon or publishable key (never the service_role key) |
| `CONTACT_EMAIL_PROVIDER` | `gmail` or `resend` (optional; chosen automatically) |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD` | the sending Gmail account and its app password |
| `CONTACT_NOTIFY_TO` | where new enquiries are sent (defaults to `GMAIL_USER`) |

To use **Resend** instead, verify a domain in Resend and set `RESEND_API_KEY`, `EMAIL_FROM` and
`CONTACT_EMAIL_PROVIDER=resend`.

## Test it

Ask a friend to send a question from `/welcome`. Then check: the new row in Supabase (Table Editor), the
notification in the owner's inbox, and the acknowledgement in the friend's inbox. Settings → "Website contact
form" shows whether it is live.
