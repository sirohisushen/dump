import { supabase } from './supabase';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;

export type Profile = {
  displayName: string;
  avatarPath: string | null;
};

export function avatarUrl(path: string | null): string | null {
  return path ? `${SUPABASE_URL}/storage/v1/object/public/avatars/${path}` : null;
}

export async function getProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('display_name, avatar_path')
    .eq('id', userId)
    .single();
  if (error) return null;
  return { displayName: data.display_name, avatarPath: data.avatar_path };
}

export async function updateDisplayName(userId: string, name: string): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({ display_name: name })
    .eq('id', userId);
  if (error) throw error;
}

/**
 * Center-crops to a square and downsizes to 256px on-device (canvas), so
 * avatars cost ~15KB instead of megabytes. Same path every time = overwrite.
 */
export async function uploadAvatar(file: File, userId: string): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const size = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.drawImage(
    bitmap,
    (bitmap.width - size) / 2,
    (bitmap.height - size) / 2,
    size,
    size,
    0,
    0,
    256,
    256,
  );
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.85),
  );
  if (!blob) throw new Error('Could not process image');

  const path = `${userId}/avatar.jpg`;
  const { error } = await supabase.storage
    .from('avatars')
    .upload(path, blob, { contentType: 'image/jpeg', upsert: true });
  if (error) throw error;

  const { error: updateError } = await supabase
    .from('profiles')
    .update({ avatar_path: path })
    .eq('id', userId);
  if (updateError) throw updateError;

  return path;
}
