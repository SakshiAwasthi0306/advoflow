-- AdvoFlow website contact form: one row per enquiry.
-- Run once in Supabase: Dashboard → SQL Editor → New query → paste this file → Run.
--
-- Row-Level Security is ON. The website uses the project's public (anon / publishable) key, and the only policy
-- lets that key INSERT a new enquiry. It cannot SELECT, UPDATE or DELETE, so nobody can read enquiries through
-- the website's key. You read them in the Supabase dashboard (Table Editor), which uses your own login.

create table if not exists public.contact_messages (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  name         text not null check (char_length(name) between 2 and 120),
  email        text not null check (char_length(email) between 3 and 254 and email like '%_@_%'),
  phone        text check (phone is null or char_length(phone) <= 20),
  organisation text check (organisation is null or char_length(organisation) <= 160),
  role         text not null default 'advocate' check (role in ('advocate', 'law_firm', 'clerk', 'student', 'other')),
  message      text not null check (char_length(message) between 10 and 4000),
  consent      boolean not null check (consent),
  source       text not null default 'advoflow-website' check (char_length(source) <= 40),
  status       text not null default 'new' check (status in ('new', 'replied', 'closed'))
);

alter table public.contact_messages enable row level security;

-- The website may add a new enquiry, and only as a fresh, consented one.
drop policy if exists "website can submit enquiries" on public.contact_messages;
create policy "website can submit enquiries"
  on public.contact_messages
  for insert
  to anon
  with check (consent and status = 'new');

-- Belt and braces: the public roles get INSERT only, nothing else.
revoke all on public.contact_messages from anon, authenticated;
grant insert on public.contact_messages to anon;

create index if not exists contact_messages_created_at on public.contact_messages (created_at desc);
