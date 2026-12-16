import { supabase } from './supabase';

export type GroupRole = 'owner' | 'member' | 'guest';

export type MemberInfo = {
  userId: string;
  role: GroupRole;
  name: string;
  avatarPath: string | null;
};

/** Everyone in a group — for the members list. RLS: members can read. */
export async function listMembers(groupId: string): Promise<MemberInfo[]> {
  const { data, error } = await supabase
    .from('group_members')
    .select('user_id, role, profiles(display_name, avatar_path)')
    .eq('group_id', groupId)
    .order('joined_at', { ascending: true });
  if (error) throw error;
  return (data as unknown as {
    user_id: string;
    role: string;
    profiles: { display_name: string; avatar_path: string | null } | null;
  }[]).map((row) => ({
    userId: row.user_id,
    role: (row.role as GroupRole) ?? 'member',
    name: row.profiles?.display_name ?? 'someone',
    avatarPath: row.profiles?.avatar_path ?? null,
  }));
}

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
  pinCode: string | null;
  hasPin: boolean;
  allowGuests: boolean;
  createdAt: string;
};

/** Owner sets or clears the group PIN (RLS: only the group creator). */
export async function setGroupPin(groupId: string, pin: string | null): Promise<void> {
  const { error } = await supabase.from('groups').update({ pin_code: pin }).eq('id', groupId);
  if (error) throw error;
}

export async function setGroupName(groupId: string, name: string): Promise<void> {
  const { error } = await supabase.from('groups').update({ name }).eq('id', groupId);
  if (error) throw error;
}

export async function setGroupAllowGuests(groupId: string, allow: boolean): Promise<void> {
  const { error } = await supabase
    .from('groups')
    .update({ allow_guests: allow })
    .eq('id', groupId);
  if (error) throw error;
}

/** You, walking out. Your photos stay. */
export async function leaveGroup(groupId: string): Promise<void> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');
  const { error } = await supabase
    .from('group_members')
    .delete()
    .eq('group_id', groupId)
    .eq('user_id', user.id);
  if (error) throw error;
}

/**
 * Owner nukes the group. DB cascades remove members + media rows.
 * NOTE: storage objects under '{groupId}/' are intentionally left
 * orphaned for now — bulk object cleanup lands with the storage phase.
 */
export async function deleteGroup(groupId: string): Promise<void> {
  const { error } = await supabase.from('groups').delete().eq('id', groupId);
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
      .select('id, name, pin_code, allow_guests, created_at')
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
      pinCode: (groupResult.data.pin_code as string | null) ?? null,
      hasPin: groupResult.data.pin_code !== null,
      allowGuests: groupResult.data.allow_guests,
      createdAt: groupResult.data.created_at,
    },
    role: (membershipResult.data?.role as GroupRole | undefined) ?? null,
  };
}
