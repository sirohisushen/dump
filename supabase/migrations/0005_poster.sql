-- ============================================================
-- dump — 0005_poster
-- Videos get an on-device generated poster frame (small photo)
-- so grids stay fast without video transcoding.
-- ============================================================

alter table public.media
  add column if not exists poster_path text;
