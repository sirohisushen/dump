import { supabase } from './supabase';

// ❤️ first: it's the double-tap-to-like emoji in the viewer, so it leads the palette
export const REACTION_EMOJIS = ['❤️', '🤙', '💀', '😭', '🔥', '🖕', '👀', '🫶', '🤡', '🗣️', '💅'] as const;

export type ReactionRow = {
  id: string;
  mediaId: string;
  userId: string;
  emoji: string;
  name: string | null;
};

export async function listReactions(groupId: string): Promise<ReactionRow[]> {
  const { data, error } = await supabase
    .from('reactions')
    .select('id, media_id, user_id, emoji, profiles(display_name), media!inner(group_id)')
    .eq('media.group_id', groupId);
  if (error) throw error;

  type Row = {
    id: string;
    media_id: string;
    user_id: string;
    emoji: string;
    profiles: { display_name: string } | null;
  };

  return ((data ?? []) as unknown as Row[]).map((row) => ({
    id: row.id,
    mediaId: row.media_id,
    userId: row.user_id,
    emoji: row.emoji,
    name: row.profiles?.display_name ?? null,
  }));
}

/** Adds the reaction if absent, removes it if present. */
export async function toggleReaction(
  mediaId: string,
  emoji: string,
  userId: string,
): Promise<'added' | 'removed'> {
  const { data: existing } = await supabase
    .from('reactions')
    .select('id')
    .eq('media_id', mediaId)
    .eq('user_id', userId)
    .eq('emoji', emoji)
    .maybeSingle();

  if (existing) {
    const { error } = await supabase.from('reactions').delete().eq('id', existing.id);
    if (error) throw error;
    return 'removed';
  }

  const { error } = await supabase
    .from('reactions')
    .insert({ media_id: mediaId, user_id: userId, emoji });
  if (error) throw error;
  return 'added';
}

export async function fetchDisplayNames(userIds: string[]): Promise<Record<string, string>> {
  const unique = [...new Set(userIds)];
  if (unique.length === 0) return {};
  const { data } = await supabase
    .from('profiles')
    .select('id, display_name')
    .in('id', unique);
  const map: Record<string, string> = {};
  for (const row of data ?? []) map[row.id] = row.display_name;
  return map;
}
