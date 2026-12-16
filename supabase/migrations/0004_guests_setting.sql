-- ============================================================
-- dump — 0004_guests_setting
-- Groups can disallow guests: only signed-up members can join.
-- ============================================================

alter table public.groups
  add column if not exists allow_guests boolean not null default true;

create or replace function public.create_group(p_name text, p_pin text default null, p_allow_guests boolean default true)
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

create or replace function public.join_group(p_group_id uuid, p_pin text default null, p_role text default 'member')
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
