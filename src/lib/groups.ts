import { supabase } from './supabase';

export type GroupRole = 'owner' | 'member' | 'guest';

export type GroupSummary = {
  id: string;
  name: string;
  createdAt: string;
  role: GroupRole;
  mediaCount: number;
  membersCount: number;
};

export type GroupDetail = {
  id: string;
  name: string;
  hasPin: boolean;
  allowGuests: boolean;
  mode: 'normal' | 'burn';
  createdAt: string;
};

/** Flip the room between normal and burn mode (live for everyone). */
export async function setGroupMode(groupId: string, mode: 'normal' | 'burn'): Promise<void> {
  const { error } = await supabase.rpc('set_group_mode', {
    p_group_id: groupId,
    p_mode: mode,
  });
  if (error) throw error;
}

export function inviteUrl(groupId: string): string {
  return `${window.location.origin}/g/${groupId}`;
}

export async function createGroup(
  name: string,
  pin: string | null,
  allowGuests: boolean,
): Promise<string> {
  const { data, error } = await supabase.rpc('create_group', {
    p_name: name,
    p_pin: pin,
    p_allow_guests: allowGuests,
  });
  if (error) throw error;
  return data as string;
}

export async function joinGroup(
  groupId: string,
  pin: string | null,
  role: 'member' | 'guest',
): Promise<void> {
  const { error } = await supabase.rpc('join_group', {
    p_group_id: groupId,
    p_pin: pin,
    p_role: role,
  });
  if (error) throw error;
}

export async function listMyGroups(): Promise<GroupSummary[]> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from('group_members')
    .select('role, groups(id, name, created_at, media(count), group_members(count))')
    .eq('user_id', user.id)
    .order('joined_at', { ascending: false });
  if (error) throw error;

  type MemberRow = {
    role: string;
    groups: {
      id: string;
      name: string;
      created_at: string;
      media: { count: number }[] | null;
      group_members: { count: number }[] | null;
    } | null;
  };

  return ((data ?? []) as unknown as MemberRow[]).flatMap((row) => {
    const g = row.groups;
    if (!g) return [];
    return [
      {
        id: g.id,
        name: g.name,
        createdAt: g.created_at,
        role: row.role as GroupRole,
        mediaCount: g.media?.[0]?.count ?? 0,
        membersCount: g.group_members?.[0]?.count ?? 0,
      },
    ];
  });
}

/**
 * Group info + the caller's membership (if any). Used by the invite screen to
 * decide between showing the gallery and the join flow. Group ids are
 * unguessable, so "knows the link" is the access gate.
 */
export async function getGroupWithMembership(
  groupId: string,
): Promise<{ group: GroupDetail; role: GroupRole | null } | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [groupResult, membershipResult] = await Promise.all([
    supabase
      .from('groups')
      .select('id, name, pin_code, allow_guests, mode, created_at')
      .eq('id', groupId)
      .single(),
    user
      ? supabase
          .from('group_members')
          .select('role')
          .eq('group_id', groupId)
          .eq('user_id', user.id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (groupResult.error || !groupResult.data) return null;
  // A membership read error must never look like "not a member" (that caused
  // a PIN-screen loop once) — surface it as a failure instead.
  if (membershipResult.error) throw membershipResult.error;

  return {
    group: {
      id: groupResult.data.id,
      name: groupResult.data.name,
      hasPin: groupResult.data.pin_code !== null,
      allowGuests: groupResult.data.allow_guests,
      mode: (groupResult.data.mode as 'normal' | 'burn') ?? 'normal',
      createdAt: groupResult.data.created_at,
    },
    role: (membershipResult.data?.role as GroupRole | undefined) ?? null,
  };
}
