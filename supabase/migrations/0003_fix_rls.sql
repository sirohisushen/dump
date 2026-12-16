-- ============================================================
-- dump — 0003_fix_rls
-- Fixes "infinite recursion detected in policy" on group_members:
-- the old membership policies queried group_members from within
-- their own policy. All membership checks now go through
-- is_group_member(), a security definer function that bypasses RLS.
-- ============================================================

-- membership check helper (bypasses RLS, so no self-referencing policies)
create function public.is_group_member(g uuid, allowed text[] default null)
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

-- ---------- group_members ----------

drop policy if exists "members readable" on public.group_members;
create policy "members readable" on public.group_members
  for select to authenticated
  using (is_group_member(group_id));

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
  for select to authenticated
  using (is_group_member(group_id));

drop policy if exists "media member upload" on public.media;
create policy "media member upload" on public.media
  for insert to authenticated with check (
    owner_id = auth.uid()
    and is_group_member(group_id, array['owner', 'member'])
  );

drop policy if exists "media owner or group owner delete" on public.media;
create policy "media owner or group owner delete" on public.media
  for delete to authenticated using (
    owner_id = auth.uid()
    or exists (
      select 1 from public.groups g
      where g.id = media.group_id and g.created_by = auth.uid()
    )
  );

-- ---------- reactions ----------

drop policy if exists "reactions member read" on public.reactions;
create policy "reactions member read" on public.reactions
  for select to authenticated
  using (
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

-- ---------- storage ----------

-- safe uuid check for the '{group_id}/...' folder convention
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
