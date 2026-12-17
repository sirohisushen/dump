-- ============================================================
-- dump — FULL SUPABASE SETUP (single script)
-- ============================================================
-- Consolidates migrations 0001–0009 into their final corrected
-- state, plus one change on top: the 'media' bucket is PRIVATE.
-- Album photos are only readable through short-lived signed URLs
-- (supabase.storage.from('media').createSignedUrl) — never
-- permanent public URLs.
--
-- Idempotent: safe to run on a fresh project or re-run over an
-- existing one (policies/functions are dropped and recreated).
--
-- Run in: Supabase Dashboard → SQL Editor.
--
-- NOT covered by SQL (set in Dashboard → Authentication):
--   • Sign-in method "Anonymous sign-ins" → enable
--   • Sign-in method "Google" → enable + client ID/secret
--   • URL Configuration → add your Vercel domain to Redirect URLs
-- ============================================================

create extension if not exists pgcrypto;

-- ============================================================
-- 1) TABLES
-- ============================================================

create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  avatar_path  text,
  created_at   timestamptz not null default now()
);

create table if not exists public.groups (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (char_length(name) between 1 and 60),
  pin_code     text check (pin_code is null or pin_code ~ '^[0-9]{4}$'),
  allow_guests boolean not null default true,
  created_by   uuid not null references public.profiles (id) on delete cascade,
  created_at   timestamptz not null default now()
);

create table if not exists public.group_members (
  group_id  uuid not null references public.groups (id) on delete cascade,
  user_id   uuid not null references public.profiles (id) on delete cascade,
  role      text not null default 'member' check (role in ('owner', 'member', 'guest')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create table if not exists public.media (
  id            uuid primary key default gen_random_uuid(),
  group_id      uuid not null references public.groups (id) on delete cascade,
  owner_id      uuid not null references public.profiles (id) on delete cascade,
  -- storage path inside the 'media' bucket: '{group_id}/{uuid}.{ext}'
  path          text not null,
  -- video poster frame: '{group_id}/{uuid}_poster.jpg'
  poster_path   text,
  mime_type     text not null,
  kind          text not null check (kind in ('photo', 'video')),
  size_bytes    bigint,
  width         integer,
  height        integer,
  caption       text,
  original_name text,
  created_at    timestamptz not null default now()
);

create table if not exists public.reactions (
  id         uuid primary key default gen_random_uuid(),
  media_id   uuid not null references public.media (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  emoji      text not null check (char_length(emoji) <= 8),
  created_at timestamptz not null default now(),
  unique (media_id, user_id, emoji)
);

create table if not exists public.comments (
  id         uuid primary key default gen_random_uuid(),
  media_id   uuid not null references public.media (id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 300),
  created_at timestamptz not null default now()
);

create table if not exists public.feedback (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references public.profiles (id) on delete set null,
  kind       text not null default 'other' check (kind in ('bug', 'idea', 'review', 'other')),
  body       text not null check (char_length(body) between 1 and 2000),
  page       text,
  created_at timestamptz not null default now()
);

-- ============================================================
-- 2) INDEXES
-- ============================================================

create index if not exists media_group_created_idx on public.media (group_id, created_at desc);
create index if not exists group_members_user_idx on public.group_members (user_id);
create index if not exists reactions_media_idx on public.reactions (media_id, created_at);
create index if not exists comments_media_idx on public.comments (media_id, created_at);

-- ============================================================
-- 3) FUNCTIONS
-- ============================================================

-- Membership check helper. security definer so RLS policies can
-- query group_members without self-referencing (no infinite
-- recursion). allowed = optional role filter.
create or replace function public.is_group_member(g uuid, allowed text[] default null)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.group_members
    where user_id = auth.uid()
      and group_id = g
      and (allowed is null or role = any (allowed))
  );
$$;

grant execute on function public.is_group_member(uuid, text[]) to authenticated;

-- Create a group and become its owner (atomic).
-- Requires a real (non-anonymous) account.
create or replace function public.create_group(
  p_name text,
  p_pin text default null,
  p_allow_guests boolean default true
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_group_id uuid;
begin
  if auth.jwt() ->> 'is_anonymous' = 'true' then
    raise exception 'Sign up with Google to create groups';
  end if;
  if p_pin is not null and p_pin !~ '^[0-9]{4}$' then
    raise exception 'PIN must be 4 digits';
  end if;
  insert into public.groups (name, pin_code, allow_guests, created_by)
    values (p_name, nullif(p_pin, ''), p_allow_guests, auth.uid())
    returning id into v_group_id;
  insert into public.group_members (group_id, user_id, role)
    values (v_group_id, auth.uid(), 'owner');
  return v_group_id;
end;
$$;

-- Join a group as member or guest; enforces the 4-digit PIN and
-- the group's allow-guests setting.
create or replace function public.join_group(
  p_group_id uuid,
  p_pin text default null,
  p_role text default 'member'
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pin text;
  v_allow_guests boolean;
begin
  if p_role not in ('member', 'guest') then
    raise exception 'invalid role';
  end if;
  select pin_code, allow_guests into v_pin, v_allow_guests from public.groups where id = p_group_id;
  if not found then
    raise exception 'group not found';
  end if;
  if auth.jwt() ->> 'is_anonymous' = 'true' and not v_allow_guests then
    raise exception 'guests not allowed';
  end if;
  if v_pin is not null and coalesce(p_pin, '') <> v_pin then
    raise exception 'wrong pin';
  end if;
  insert into public.group_members (group_id, user_id, role)
    values (p_group_id, auth.uid(), p_role)
    on conflict (group_id, user_id) do nothing;
end;
$$;

grant execute on function public.create_group(text, text, boolean) to authenticated;
grant execute on function public.join_group(uuid, text, text) to authenticated;

-- Auto-create a profile on signup. Guests get 'Guest';
-- signed-up users get the email local-part.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    case
      when new.is_anonymous then 'Guest'
      else split_part(coalesce(new.email, 'friend'), '@', 1)
    end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================
-- 4) ROW LEVEL SECURITY
-- ============================================================

alter table public.profiles      enable row level security;
alter table public.groups        enable row level security;
alter table public.group_members enable row level security;
alter table public.media         enable row level security;
alter table public.reactions     enable row level security;
alter table public.comments      enable row level security;
alter table public.feedback      enable row level security;

-- ---------- profiles ----------
-- readable by any signed-in user (member lists), self-update only
drop policy if exists "profiles readable" on public.profiles;
create policy "profiles readable" on public.profiles
  for select to authenticated using (true);

drop policy if exists "profiles self update" on public.profiles;
create policy "profiles self update" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- ---------- groups ----------
-- unlisted-by-id: any signed-in user can read (they need the link to know the id)
drop policy if exists "groups readable" on public.groups;
create policy "groups readable" on public.groups
  for select to authenticated using (true);

drop policy if exists "groups owner update" on public.groups;
create policy "groups owner update" on public.groups
  for update to authenticated using (created_by = auth.uid()) with check (created_by = auth.uid());

drop policy if exists "groups owner delete" on public.groups;
create policy "groups owner delete" on public.groups
  for delete to authenticated using (created_by = auth.uid());

-- ---------- group_members ----------
-- inserts go exclusively through join_group/create_group RPCs
drop policy if exists "members readable" on public.group_members;
create policy "members readable" on public.group_members
  for select to authenticated using (is_group_member(group_id));

drop policy if exists "members no direct insert" on public.group_members;
create policy "members no direct insert" on public.group_members
  for insert to authenticated with check (false);

drop policy if exists "members leave or owner kicks" on public.group_members;
create policy "members leave or owner kicks" on public.group_members
  for delete to authenticated using (
    user_id = auth.uid()
    or exists (
      select 1 from public.groups g
      where g.id = group_members.group_id and g.created_by = auth.uid()
    )
  );

-- ---------- media ----------
drop policy if exists "media member read" on public.media;
create policy "media member read" on public.media
  for select to authenticated using (is_group_member(group_id));

drop policy if exists "media member upload" on public.media;
create policy "media member upload" on public.media
  for insert to authenticated with check (
    owner_id = auth.uid()
    and is_group_member(group_id, array['owner', 'member'])
  );

-- caption editing: owner only
drop policy if exists "media owner caption" on public.media;
create policy "media owner caption" on public.media
  for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists "media owner or group owner delete" on public.media;
create policy "media owner or group owner delete" on public.media
  for delete to authenticated using (
    owner_id = auth.uid()
    or exists (
      select 1 from public.groups g
      where g.created_by = auth.uid() and g.id = media.group_id
    )
  );

-- ---------- reactions ----------
drop policy if exists "reactions member read" on public.reactions;
create policy "reactions member read" on public.reactions
  for select to authenticated using (
    exists (
      select 1 from public.media m
      where m.id = reactions.media_id and is_group_member(m.group_id)
    )
  );

drop policy if exists "reactions member insert" on public.reactions;
create policy "reactions member insert" on public.reactions
  for insert to authenticated with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.media m
      where m.id = reactions.media_id and is_group_member(m.group_id)
    )
  );

drop policy if exists "reactions own delete" on public.reactions;
create policy "reactions own delete" on public.reactions
  for delete to authenticated using (user_id = auth.uid());

-- ---------- comments ----------
drop policy if exists "comments member read" on public.comments;
create policy "comments member read" on public.comments
  for select to authenticated using (
    exists (
      select 1 from public.media m
      where m.id = comments.media_id and is_group_member(m.group_id)
    )
  );

drop policy if exists "comments member insert" on public.comments;
create policy "comments member insert" on public.comments
  for insert to authenticated with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.media m
      where m.id = comments.media_id and is_group_member(m.group_id)
    )
  );

drop policy if exists "comments own delete" on public.comments;
create policy "comments own delete" on public.comments
  for delete to authenticated using (user_id = auth.uid());

-- ---------- feedback ----------
-- anyone signed in (guests count) can submit; read own only —
-- everything is read via the dashboard/service role.
drop policy if exists "feedback anyone signed in can submit" on public.feedback;
create policy "feedback anyone signed in can submit" on public.feedback
  for insert to authenticated with check (user_id = auth.uid() or user_id is null);

drop policy if exists "feedback read own" on public.feedback;
create policy "feedback read own" on public.feedback
  for select to authenticated using (user_id = auth.uid());

-- ============================================================
-- 5) REALTIME (new uploads, reactions, comments appear live)
-- ============================================================

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'media') then
    alter publication supabase_realtime add table public.media;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'reactions') then
    alter publication supabase_realtime add table public.reactions;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'comments') then
    alter publication supabase_realtime add table public.comments;
  end if;
end $$;

-- ============================================================
-- 6) STORAGE
-- ============================================================

-- ---------- media bucket: PRIVATE ----------
-- Album photos are private. Reads happen ONLY through signed URLs
-- (createSignedUrl), which are checked against the member-read
-- policy below at request time. NOTE: the app code must build
-- signed URLs (src/lib/media.ts), not /object/public/ paths.
insert into storage.buckets (id, name, public)
values ('media', 'media', false)
on conflict (id) do update set public = false;

-- members (incl. anonymous guests) may read objects in folders of
-- groups they belong to — this is what authorizes createSignedUrl
drop policy if exists "media bucket public read" on storage.objects;
drop policy if exists "media bucket member read" on storage.objects;
create policy "media bucket member read" on storage.objects
  for select to authenticated using (
    bucket_id = 'media'
    and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    and is_group_member(((storage.foldername(name))[1])::uuid)
  );

-- upload only into your own group's folder: '{group_id}/{file}'
-- (owner/member roles only — guests can view but not upload)
drop policy if exists "media bucket member upload" on storage.objects;
create policy "media bucket member upload" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'media'
    and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    and is_group_member(
      ((storage.foldername(name))[1])::uuid,
      array['owner', 'member']
    )
  );

-- delete: uploader or group owner
drop policy if exists "media bucket owner delete" on storage.objects;
create policy "media bucket owner delete" on storage.objects
  for delete to authenticated using (
    bucket_id = 'media'
    and (
      owner = auth.uid()
      or (
        (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
        and exists (
          select 1 from public.groups g
          where g.created_by = auth.uid()
            and g.id::text = (storage.foldername(name))[1]
        )
      )
    )
  );

-- ---------- avatars bucket: public (low sensitivity) ----------
-- avatars/{user_id}/avatar.jpg — users write only their own folder
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

drop policy if exists "avatars public read" on storage.objects;
create policy "avatars public read" on storage.objects
  for select to public using (bucket_id = 'avatars');

drop policy if exists "avatars own write" on storage.objects;
create policy "avatars own write" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars own update" on storage.objects;
create policy "avatars own update" on storage.objects
  for update to authenticated using (
    bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars own delete" on storage.objects;
create policy "avatars own delete" on storage.objects
  for delete to authenticated using (
    bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ============================================================
-- DONE.
-- Verify afterwards:
--   1. SELECT public FROM storage.buckets WHERE id='media';  → false
--   2. Old public photo URL (object/public/media/...) → 400
--   3. Open an album as member → images load via object/sign/ URLs
--   4. Guest via invite link → can view; upload depends on role
-- REMINDER: app code (src/lib/media.ts) must use createSignedUrl.
-- ============================================================
