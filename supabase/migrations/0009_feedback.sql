-- ============================================================
-- dump — 0009_feedback
-- /review page: bugs, ideas, reviews. Signed-in users (guests count)
-- can submit; users can read their own; we read everything via the
-- dashboard/service role.
-- ============================================================

create table public.feedback (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references public.profiles (id) on delete set null,
  kind       text not null default 'other' check (kind in ('bug', 'idea', 'review', 'other')),
  body       text not null check (char_length(body) between 1 and 2000),
  page       text,
  created_at timestamptz not null default now()
);

alter table public.feedback enable row level security;

create policy "feedback anyone signed in can submit" on public.feedback
  for insert to authenticated with check (user_id = auth.uid() or user_id is null);

create policy "feedback read own" on public.feedback
  for select to authenticated using (user_id = auth.uid());
