-- ============================================================
-- dump — 0008_media_caption
-- Optional caption on every upload. Uploads stay instant; captions
-- are added afterwards in the viewer. Only the owner can edit.
-- ============================================================

alter table public.media add column if not exists caption text;

create policy "media owner caption" on public.media
  for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());
