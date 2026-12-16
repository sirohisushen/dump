import { supabase } from './supabase';

export type MediaKind = 'photo' | 'video';

export type MediaItem = {
  id: string;
  groupId: string;
  ownerId: string;
  path: string;
  posterPath: string | null;
  mimeType: string;
  kind: MediaKind;
  sizeBytes: number | null;
  width: number | null;
  height: number | null;
  caption: string | null;
  originalName: string | null;
  createdAt: string;
};

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const IMAGEKIT_ENDPOINT = import.meta.env.VITE_IMAGEKIT_URL_ENDPOINT as
  | string
  | undefined;

/** Full-resolution original — what downloads use. */
export function mediaUrl(item: Pick<MediaItem, 'path'>): string {
  return `${SUPABASE_URL}/storage/v1/object/public/media/${item.path}`;
}

/** Poster frame for videos (falls back to the video file itself). */
export function posterUrl(item: MediaItem): string | null {
  return item.posterPath
    ? `${SUPABASE_URL}/storage/v1/object/public/media/${item.posterPath}`
    : null;
}

/**
 * Small, compressed grid thumbnail via ImageKit's CDN transform of the
 * original (no extra storage). Requires an ImageKit "Web Server" origin
 * pinned to the Supabase media bucket (see .env.example), so the ImageKit
 * account can only ever transform our own images. Falls back to the
 * original when ImageKit isn't configured.
 */
export function thumbUrl(item: Pick<MediaItem, 'path'>, width = 720, quality = 80): string {
  if (!IMAGEKIT_ENDPOINT) return mediaUrl(item);
  return `${IMAGEKIT_ENDPOINT}/${item.path}?tr=w-${width},q-${quality},fo-auto`;
}

// ---------- reading ----------

/** Adds or edits a caption after upload (owner only — RLS enforced). */
export async function setCaption(mediaId: string, caption: string): Promise<void> {
  const { error } = await supabase.from('media').update({ caption }).eq('id', mediaId);
  if (error) throw error;
}

export async function listMedia(groupId: string): Promise<MediaItem[]> {
  const { data, error } = await supabase
    .from('media')
    .select(
      'id, group_id, owner_id, path, poster_path, mime_type, kind, size_bytes, width, height, caption, original_name, created_at',
    )
    .eq('group_id', groupId)
    .order('created_at', { ascending: false });
  if (error) throw error;

  return (data ?? []).map((row) => ({
    id: row.id,
    groupId: row.group_id,
    ownerId: row.owner_id,
    path: row.path,
    posterPath: row.poster_path,
    mimeType: row.mime_type,
    kind: row.kind,
    sizeBytes: row.size_bytes,
    width: row.width,
    height: row.height,
    caption: row.caption,
    originalName: row.original_name,
    createdAt: row.created_at,
  }));
}

// ---------- sharing / downloading ----------

/** Saves the untouched original to the device. */
export async function downloadMedia(item: Pick<MediaItem, 'path' | 'originalName'>): Promise<void> {
  // fetch to blob so the browser saves the file instead of navigating to it
  const res = await fetch(mediaUrl(item));
  if (!res.ok) throw new Error('Download failed');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = item.originalName ?? 'dump';
  a.click();
  URL.revokeObjectURL(url);
}

// ---------- uploading ----------

function fileKind(file: File): MediaKind {
  return file.type.startsWith('video/') ? 'video' : 'photo';
}

/** Image dimensions (null when the browser can't decode, e.g. HEIC on Chrome). */
async function imageDimensions(file: File) {
  try {
    const bitmap = await createImageBitmap(file);
    const dims = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return dims;
  } catch {
    return { width: null, height: null };
  }
}

/** Video dimensions + a poster frame captured from ~1s in. */
async function videoInfo(file: File): Promise<{
  width: number | null;
  height: number | null;
  poster: Blob | null;
}> {
  const url = URL.createObjectURL(file);
  try {
    const video = document.createElement('video');
    video.muted = true;
    video.src = url;

    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error('Video not readable'));
      setTimeout(() => reject(new Error('Video metadata timeout')), 8000);
    });

    // jump near the start for a representative frame
    await new Promise<void>((resolve) => {
      video.onseeked = () => resolve();
      video.currentTime = Math.min(1, video.duration / 2);
      setTimeout(resolve, 2000);
    });

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx || !canvas.width) return { width: null, height: null, poster: null };
    ctx.drawImage(video, 0, 0);

    const poster = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.8),
    );
    return { width: video.videoWidth || null, height: video.videoHeight || null, poster };
  } catch {
    return { width: null, height: null, poster: null };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export type UploadProgress = {
  total: number;
  done: number;
  currentFile: string;
};

/**
 * Uploads files to the group's folder in Supabase Storage as full-quality
 * originals and registers them in the media table. One row per file.
 * Storage layout: '{group_id}/{uuid}.{ext}' (+ '{uuid}_poster.jpg' for video).
 */
export async function uploadFiles(
  groupId: string,
  files: File[],
  onProgress: (p: UploadProgress) => void,
): Promise<void> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');

  let done = 0;
  for (const file of files) {
    onProgress({ total: files.length, done, currentFile: file.name });

    const kind = fileKind(file);
    const id = crypto.randomUUID();
    const ext = file.name.includes('.') ? file.name.split('.').pop() : '';
    const path = `${groupId}/${id}${ext ? `.${ext}` : ''}`;

    let posterPath: string | null = null;
    let width: number | null = null;
    let height: number | null = null;

    if (kind === 'photo') {
      ({ width, height } = await imageDimensions(file));
    } else {
      const info = await videoInfo(file);
      width = info.width;
      height = info.height;
      if (info.poster) {
        posterPath = `${groupId}/${id}_poster.jpg`;
        const { error: posterError } = await supabase.storage
          .from('media')
          .upload(posterPath, info.poster, { contentType: 'image/jpeg' });
        if (posterError) posterPath = null; // grid still works via <video>
      }
    }

    const { error: uploadError } = await supabase.storage
      .from('media')
      .upload(path, file, { contentType: file.type || 'application/octet-stream' });
    if (uploadError) throw uploadError;

    const { error: insertError } = await supabase.from('media').insert({
      group_id: groupId,
      owner_id: user.id,
      path,
      poster_path: posterPath,
      mime_type: file.type || 'application/octet-stream',
      kind,
      size_bytes: file.size,
      width,
      height,
      original_name: file.name,
    });
    if (insertError) {
      // Row failed: don't leave an orphaned file in storage.
      await supabase.storage.from('media').remove([path, ...(posterPath ? [posterPath] : [])]);
      throw insertError;
    }

    done += 1;
    onProgress({ total: files.length, done, currentFile: file.name });
  }
}
