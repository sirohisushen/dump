import { supabase } from './supabase';

export type Comment = {
  id: string;
  mediaId: string;
  userId: string;
  body: string;
  createdAt: string;
  name: string | null;
  avatarPath: string | null;
};

export async function listComments(mediaId: string): Promise<Comment[]> {
  const { data, error } = await supabase
    .from('comments')
    .select('id, media_id, user_id, body, created_at, profiles(display_name, avatar_path)')
    .eq('media_id', mediaId)
    .order('created_at', { ascending: true });
  if (error) throw error;

  type Row = {
    id: string;
    media_id: string;
    user_id: string;
    body: string;
    created_at: string;
    profiles: { display_name: string; avatar_path: string | null } | null;
  };

  return ((data ?? []) as unknown as Row[]).map((row) => ({
    id: row.id,
    mediaId: row.media_id,
    userId: row.user_id,
    body: row.body,
    createdAt: row.created_at,
    name: row.profiles?.display_name ?? null,
    avatarPath: row.profiles?.avatar_path ?? null,
  }));
}

export async function addComment(mediaId: string, body: string): Promise<void> {
  const { error } = await supabase.from('comments').insert({
    media_id: mediaId,
    body: body.trim().slice(0, 300),
  });
  if (error) throw error;
}

export function timeAgo(iso: string): string {
  const seconds = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return 'now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}
