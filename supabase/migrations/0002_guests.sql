-- ============================================================
-- dump — 0002_guests
-- Guests = Supabase anonymous users. They can open invites, view
-- and upload; signing up with Google links their identity in place.
-- ============================================================

-- Group creation requires a real (non-anonymous) account.
create or replace function public.create_group(p_name text, p_pin text default null)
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
  insert into public.groups (name, pin_code, created_by)
    values (p_name, nullif(p_pin, ''), auth.uid())
    returning id into v_group_id;
  insert into public.group_members (group_id, user_id, role)
    values (v_group_id, auth.uid(), 'owner');
  return v_group_id;
end;
$$;

-- Anonymous users get a 'Guest' profile instead of an email-derived name.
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
