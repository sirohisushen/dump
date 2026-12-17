import { supabase } from './supabase';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;

export type Profile = {
  displayName: string;
  avatarPath: string | null;
};

export function avatarUrl(path: string | null): string | null {
  if (!path) return null;
  // dicebear spec stored in avatar_path ('dicebear:<style>/<seed>?skin=..')
  if (path.startsWith('dicebear:')) {
    const spec = parseDiceSpec(path);
    return spec ? dicebearUrl(spec.style, spec.seed, spec) : null;
  }
  return `${SUPABASE_URL}/storage/v1/object/public/avatars/${path}`;
}

// ---------- dicebear avatars (the default face) ----------

export const DICEBEAR_STYLES = [
  { key: 'adventurer', label: 'adventurer' },
  { key: 'big-smile', label: 'smile' },
  { key: 'lorelei', label: 'lorelei' },
  { key: 'micah', label: 'micah' },
  { key: 'open-peeps', label: 'peeps' },
  { key: 'fun-emoji', label: 'emoji' },
  { key: 'notionists', label: 'notion' },
  { key: 'avataaars', label: 'classic' },
] as const;

/** A fully-specified dicebear look — every knob the avatar maker exposes. */
export type DiceSpec = {
  style: string;
  seed: string;
  skin?: string; // hex without '#'
  hair?: string; // hex without '#'
  bg?: string; // hex without '#'
  glasses?: boolean;
  earrings?: boolean;
};

const DEFAULT_BG = 'b6e3f4,c0aede,d1d4f9,ffd5dc,ffdfbf';

/** Build the dicebear CDN url. Extra knobs are ignored by styles that lack them. */
export function dicebearUrl(style: string, seed: string, opts: Partial<DiceSpec> = {}): string {
  const p = new URLSearchParams();
  p.set('seed', seed);
  p.set('backgroundColor', opts.bg ?? DEFAULT_BG);
  if (opts.skin) p.set('skinColor', opts.skin);
  if (opts.hair) p.set('hairColor', opts.hair);
  if (opts.glasses !== undefined) p.set('glassesProbability', opts.glasses ? '100' : '0');
  if (opts.earrings !== undefined) p.set('earringsProbability', opts.earrings ? '100' : '0');
  return `https://api.dicebear.com/9.x/${style}/svg?${p.toString()}`;
}

/** Encode a spec into the compact `dicebear:<style>/<seed>?skin=..&hair=..` path. */
export function encodeDiceSpec(spec: DiceSpec): string {
  const q: string[] = [];
  if (spec.skin) q.push(`skin=${spec.skin}`);
  if (spec.hair) q.push(`hair=${spec.hair}`);
  if (spec.bg) q.push(`bg=${spec.bg}`);
  if (spec.glasses !== undefined) q.push(`glasses=${spec.glasses ? '1' : '0'}`);
  if (spec.earrings !== undefined) q.push(`earrings=${spec.earrings ? '1' : '0'}`);
  const query = q.length > 0 ? `?${q.join('&')}` : '';
  return `dicebear:${spec.style}/${encodeURIComponent(spec.seed)}${query}`;
}

/** Parse a stored dicebear path (with or without the option suffix). */
export function parseDiceSpec(path: string | null | undefined): DiceSpec | null {
  if (!path || !path.startsWith('dicebear:')) return null;
  const [body = '', query = ''] = path.slice('dicebear:'.length).split('?');
  const slash = body.indexOf('/');
  const style = slash === -1 ? body : body.slice(0, slash);
  const rawSeed = slash === -1 ? '' : body.slice(slash + 1);
  const seed = decodeURIComponent(rawSeed);
  if (!style || !seed) return null;
  const params = new URLSearchParams(query);
  return {
    style,
    seed,
    skin: params.get('skin') ?? undefined,
    hair: params.get('hair') ?? undefined,
    bg: params.get('bg') ?? undefined,
    glasses: params.has('glasses') ? params.get('glasses') === '1' : undefined,
    earrings: params.has('earrings') ? params.get('earrings') === '1' : undefined,
  };
}

/**
 * The avatar URL for anyone: an uploaded photo wins, then a stored
 * dicebear spec, then a stable dicebear generated from the user's id —
 * so EVERYONE has a face by default, everywhere.
 */
export function avatarFor(avatarPath: string | null | undefined, seed: string): string {
  if (avatarPath) {
    const url = avatarUrl(avatarPath);
    if (url) return url;
  }
  return dicebearUrl('adventurer', seed);
}

export function randomAvatarSeed(): string {
  return crypto.randomUUID().replace(/-/g, '').slice(0, 10);
}

/** Save a customized dicebear as the profile avatar. */
export async function setAvatarSpec(userId: string, spec: DiceSpec): Promise<string> {
  const path = encodeDiceSpec(spec);
  const { error } = await supabase
    .from('profiles')
    .update({ avatar_path: path })
    .eq('id', userId);
  if (error) throw error;
  return path;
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
