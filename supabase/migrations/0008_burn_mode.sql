-- ============================================================
-- dump — 0008_burn_mode
-- Room mode: 'normal' | 'burn'. Any member can flip it; realtime
-- syncs it to everyone with the group open.
-- ============================================================

alter table public.groups
  add column if not exists mode text not null default 'normal'
  check (mode in ('normal', 'burn'));

create function public.set_group_mode(p_group_id uuid, p_mode text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_mode not in ('normal', 'burn') then
    raise exception 'invalid mode';
  end if;
  if not is_group_member(p_group_id) then
    raise exception 'not a member';
  end if;
  update public.groups set mode = p_mode where id = p_group_id;
end;
$$;

grant execute on function public.set_group_mode(uuid, text) to authenticated;

alter publication supabase_realtime add table public.groups;
