-- ============================================================
-- dump — 0001_init
-- Run once in Supabase Dashboard → SQL Editor.
-- Creates: profiles, groups, group_members, media, reactions,
-- RLS policies, join/create RPCs, storage bucket 'media'.
-- ============================================================

-- ---------- tables ----------

create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  created_at   timestamptz not null default now()
);

create table public.groups (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 60),
  pin_code   text check (pin_code is null or pin_code ~ '^[0-9]{4}$'),
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.group_members (
  group_id  uuid not null references public.groups (id) on delete cascade,
  user_id   uuid not null references public.profiles (id) on delete cascade,
  role      text not null default 'member' check (role in ('owner', 'member', 'guest')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create table public.media (
  id            uuid primary key default gen_random_uuid(),
  group_id      uuid not null references public.groups (id) on delete cascade,
  owner_id      uuid not null references public.profiles (id) on delete cascade,
  -- storage path inside the 'media' bucket: '{group_id}/{uuid}.{ext}'
  path          text not null,
  mime_type     text not null,
  kind          text not null check (kind in ('photo', 'video')),
  size_bytes    bigint,
  width         integer,
  height        integer,
  original_name text,
  created_at    timestamptz not null default now()
);

create table public.reactions (
  id         uuid primary key default gen_random_uuid(),
  media_id   uuid not null references public.media (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  emoji      text not null check (char_length(emoji) <= 8),
  created_at timestamptz not null default now(),
  unique (media_id, user_id, emoji)
);

-- ---------- indexes ----------

create index media_group_created_idx on public.media (group_id, created_at desc);
create index group_members_user_idx on public.group_members (user_id);
create index reactions_media_idx on public.reactions (media_id, created_at);

-- ---------- row level security ----------

alter table public.profiles      enable row level security;
alter table public.groups        enable row level security;
alter table public.group_members enable row level security;
alter table public.media         enable row level security;
alter table public.reactions     enable row level security;

-- profiles: readable by any signed-in user (member lists), self-update only
create policy "profiles readable" on public.profiles
  for select to authenticated using (true);
create policy "profiles self update" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- groups: unlisted-by-id — any signed-in user can read (they need the link to know the id)
create policy "groups readable" on public.groups
  for select to authenticated using (true);
create policy "groups owner update" on public.groups
  for update to authenticated using (created_by = auth.uid()) with check (created_by = auth.uid());
create policy "groups owner delete" on public.groups
  for delete to authenticated using (created_by = auth.uid());

-- group_members: inserts go exclusively through join_group/create_group RPCs.
-- Read: you can see members of groups you belong to, plus your own rows.
create policy "members readable" on public.group_members
  for select to authenticated using (
    user_id = auth.uid()
    or exists (
      select 1 from public.group_members me
      where me.group_id = group_members.group_id and me.user_id = auth.uid()
    )
  );
create policy "members no direct insert" on public.group_members
  for insert to authenticated with check (false);
create policy "members leave or owner kicks" on public.group_members
  for delete to authenticated using (
    user_id = auth.uid()
    or exists (
      select 1 from public.groups g
      where g.id = group_members.group_id and g.created_by = auth.uid()
    )
  );

-- media: members see; only owner/member roles upload; owner or group owner can remove
create policy "media member read" on public.media
  for select to authenticated using (
    exists (
      select 1 from public.group_members gm
      where gm.group_id = media.group_id and gm.user_id = auth.uid()
    )
  );
create policy "media member upload" on public.media
  for insert to authenticated with check (
    owner_id = auth.uid()
    and exists (
      select 1 from public.group_members gm
      where gm.group_id = media.group_id and gm.user_id = auth.uid()
        and gm.role in ('owner', 'member')
    )
  );
create policy "media owner or group owner delete" on public.media
  for delete to authenticated using (
    owner_id = auth.uid()
    or exists (
      select 1 from public.groups g
      where g.id = media.group_id and g.created_by = auth.uid()
    )
  );

-- reactions: members react once per emoji, can remove their own
create policy "reactions member read" on public.reactions
  for select to authenticated using (
    exists (
      select 1 from public.group_members gm
      join public.media m on m.group_id = gm.group_id
      where m.id = reactions.media_id and gm.user_id = auth.uid()
    )
  );
create policy "reactions member insert" on public.reactions
  for insert to authenticated with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.group_members gm
      join public.media m on m.group_id = gm.group_id
      where m.id = reactions.media_id and gm.user_id = auth.uid()
    )
  );
create policy "reactions own delete" on public.reactions
  for delete to authenticated using (user_id = auth.uid());

-- ---------- RPCs ----------

-- Create a group and become its owner (atomic).
create function public.create_group(p_name text, p_pin text default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_group_id uuid;
begin
  if p_pin is not null and p_pin !~ '^[0-9]{4}$' then
    raise exception 'PIN must be 4 digits';
  end if;
  insert into public.groups (name, pin_code, created_by)
    values (p_name, nullif(p_pin, ''), auth.uid())
    returning id into v_group_id;
  insert into public.group_members (group_id, user_id, role)
    values (v_group_id, auth.uid(), 'owner');
  return v_group_id;
end;
$$;

-- Join a group as member or guest; enforces the 4-digit PIN when set.
create function public.join_group(p_group_id uuid, p_pin text default null, p_role text default 'member')
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pin text;
begin
  if p_role not in ('member', 'guest') then
    raise exception 'invalid role';
  end if;
  select pin_code into v_pin from public.groups where id = p_group_id;
  if not found then
    raise exception 'group not found';
  end if;
  if v_pin is not null and coalesce(p_pin, '') <> v_pin then
    raise exception 'wrong pin';
  end if;
  insert into public.group_members (group_id, user_id, role)
    values (p_group_id, auth.uid(), p_role)
    on conflict (group_id, user_id) do nothing;
end;
$$;

grant execute on function public.create_group(text, text) to authenticated;
grant execute on function public.join_group(uuid, text, text) to authenticated;

-- ---------- auto-create profile on signup ----------

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, split_part(coalesce(new.email, 'friend'), '@', 1))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- realtime (reactions + gallery updates) ----------

alter publication supabase_realtime add table public.media;
alter publication supabase_realtime add table public.reactions;

-- ---------- storage ----------

insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do nothing;

-- public read (paths are unguessable uuids)
create policy "media bucket public read" on storage.objects
  for select to public using (bucket_id = 'media');

-- upload only into your own group's folder: '{group_id}/{file}'
create policy "media bucket member upload" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'media'
    and exists (
      select 1 from public.group_members gm
      where gm.user_id = auth.uid()
        and gm.role in ('owner', 'member')
        and gm.group_id::text = (storage.foldername(name))[1]
    )
  );

-- delete: uploader or group owner
create policy "media bucket owner delete" on storage.objects
  for delete to authenticated using (
    bucket_id = 'media'
    and (
      owner = auth.uid()
      or exists (
        select 1 from public.groups g
        where g.created_by = auth.uid()
          and g.id::text = (storage.foldername(name))[1]
      )
    )
  );
