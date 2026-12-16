-- ============================================================
-- dump — 0006_comments
-- One-liner comments on media. Reactions show who reacted via
-- the existing profiles join.
-- ============================================================

create table public.comments (
  id         uuid primary key default gen_random_uuid(),
  media_id   uuid not null references public.media (id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 300),
  created_at timestamptz not null default now()
);

create index comments_media_idx on public.comments (media_id, created_at);

alter table public.comments enable row level security;

-- members read, members post as themselves, delete own (group owner via media)
create policy "comments member read" on public.comments
  for select to authenticated
  using (
    exists (
      select 1 from public.media m
      where m.id = comments.media_id and is_group_member(m.group_id)
    )
  );

create policy "comments member insert" on public.comments
  for insert to authenticated with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.media m
      where m.id = comments.media_id and is_group_member(m.group_id)
    )
  );

create policy "comments own delete" on public.comments
  for delete to authenticated using (user_id = auth.uid());

alter publication supabase_realtime add table public.comments;
