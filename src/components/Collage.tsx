import { useEffect, useRef, useState } from 'react';
import type { GroupDetail } from '../lib/groups';
import { thumbUrl, type MediaItem } from '../lib/media';

const MAX_PICKS = 9;

const RATIOS = [
  { key: '4:5', w: 1080, h: 1350 },
  { key: '1:1', w: 1080, h: 1080 },
  { key: '9:16', w: 1080, h: 1920 },
] as const;
type RatioKey = (typeof RATIOS)[number]['key'];

const INK = '#09080A';
const MAGENTA = '#FF1E56';
const MUTED = '#8A8791';

/**
 * Branded collage maker: pick up to 9 photos from the group, get a
 * shareable card (group name · N photos · dump. watermark) rendered on a
 * canvas — no extra deps, downloads and native-shares as a PNG.
 */
export function Collage({
  group,
  items,
  onClose,
}: {
  group: GroupDetail;
  items: MediaItem[];
  onClose: () => void;
}) {
  const photos = items.filter((m) => m.kind === 'photo');
  const [picked, setPicked] = useState<MediaItem[]>([]);
  const [stage, setStage] = useState<'pick' | 'compose'>('pick');
  const [ratio, setRatio] = useState<RatioKey>('4:5');

  const toggle = (m: MediaItem) => {
    setPicked((prev) => {
      if (prev.some((p) => p.id === m.id)) return prev.filter((p) => p.id !== m.id);
      if (prev.length >= MAX_PICKS) return prev;
      return [...prev, m];
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-ink">
      <header className="safe-top flex items-center justify-between px-4 py-3">
        <button onClick={onClose} className="no-select px-2 py-1 text-[0.95rem] text-muted">
          Close
        </button>
        <h1 className="text-[0.95rem] font-black tracking-tight">
          collage<span className="text-magenta">.</span>
        </h1>
        {stage === 'compose' ? (
          <button
            onClick={() => setStage('pick')}
            className="no-select px-2 py-1 text-sm font-bold text-magenta"
          >
            Edit
          </button>
        ) : (
          <span className="w-10" />
        )}
      </header>

      {stage === 'pick' ? (
        <PickStage photos={photos} picked={picked} onToggle={toggle} onDone={() => setStage('compose')} />
      ) : (
        <ComposeStage group={group} picked={picked} ratio={ratio} onRatio={setRatio} />
      )}
    </div>
  );
}

// ---------- stage 1: pick photos ----------

function PickStage({
  photos,
  picked,
  onToggle,
  onDone,
}: {
  photos: MediaItem[];
  picked: MediaItem[];
  onToggle: (m: MediaItem) => void;
  onDone: () => void;
}) {
  const orderOf = (id: string) => picked.findIndex((p) => p.id === id) + 1;

  return (
    <>
      <div className="flex items-center justify-between px-4 pb-2">
        <p className="text-xs text-muted">
          {picked.length === 0
            ? `Pick up to ${MAX_PICKS} photos`
            : `${picked.length}/${MAX_PICKS} selected`}
        </p>
        {picked.length > 0 && (
          <button
            onClick={() => onToggle(picked[picked.length - 1]!)}
            className="text-xs font-bold text-muted"
          >
            undo
          </button>
        )}
      </div>

      <div className="grid flex-1 grid-cols-3 content-start gap-1.5 overflow-y-auto px-3 pb-4">
        {photos.map((m) => {
          const order = orderOf(m.id);
          const chosen = order > 0;
          return (
            <button
              key={m.id}
              onClick={() => onToggle(m)}
              className={`no-select relative aspect-square overflow-hidden rounded-lg transition ${
                chosen ? 'ring-2 ring-magenta' : ''
              }`}
            >
              <img
                src={thumbUrl(m, 480, 75)}
                alt=""
                loading="lazy"
                className="size-full object-cover"
              />
              {chosen && (
                <span className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-magenta text-xs font-black text-on-accent">
                  {order}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="safe-bottom border-t border-line px-4 py-3">
        <button
          onClick={onDone}
          disabled={picked.length < 2}
          className="no-select w-full rounded-full bg-magenta py-3.5 text-base font-black text-on-accent transition active:scale-[0.98] disabled:opacity-40"
        >
          {picked.length < 2 ? 'Pick at least 2' : 'Make it ✦'}
        </button>
      </div>
    </>
  );
}

// ---------- stage 2: compose + export ----------

function ComposeStage({
  group,
  picked,
  ratio,
  onRatio,
}: {
  group: GroupDetail;
  picked: MediaItem[];
  ratio: RatioKey;
  onRatio: (r: RatioKey) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgCache = useRef<Map<string, HTMLImageElement>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // (re)draw whenever picks or ratio change
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    (async () => {
      try {
        const imgs: HTMLImageElement[] = [];
        for (const m of picked) {
          const cached = imgCache.current.get(m.id);
          if (cached) {
            imgs.push(cached);
            continue;
          }
          const img = await loadImage(thumbUrl(m, 1080, 85));
          imgCache.current.set(m.id, img);
          imgs.push(img);
        }
        if (cancelled || !canvasRef.current) return;
        drawCollage(canvasRef.current, imgs, group, ratio);
        setLoading(false);
      } catch {
        if (!cancelled) {
          setError("Couldn't load the photos. Check your connection.");
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [picked, group, ratio]);

  async function exportBlob(): Promise<Blob | null> {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    return new Promise((resolve) => {
      try {
        canvas.toBlob((b) => resolve(b), 'image/png');
      } catch {
        resolve(null); // tainted canvas (CORS) — shouldn't happen with our CDNs
      }
    });
  }

  function safeName(): string {
    return `dump-${group.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
  }

  async function download() {
    const blob = await exportBlob();
    if (!blob) return setError('Could not export the collage.');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = safeName();
    a.click();
    URL.revokeObjectURL(url);
  }

  async function share() {
    const blob = await exportBlob();
    if (!blob) return setError('Could not export the collage.');
    const file = new File([blob], safeName(), { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: group.name });
        return;
      } catch {
        return; // dismissed
      }
    }
    await download(); // no share-sheet support → save instead
  }

  const r = RATIOS.find((x) => x.key === ratio)!;

  return (
    <>
      <div className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-2">
        <canvas
          ref={canvasRef}
          width={r.w}
          height={r.h}
          className="max-h-full max-w-full rounded-2xl shadow-[0_24px_64px_rgba(0,0,0,0.6)]"
        />
        {loading && (
          <div className="absolute inset-0 grid place-items-center bg-ink/70">
            <span className="text-sm text-muted">sticking photos together…</span>
          </div>
        )}
      </div>

      {error && <p className="px-4 pb-2 text-center text-sm text-coral">{error}</p>}

      <div className="safe-bottom border-t border-line px-4 pb-3 pt-3">
        <div className="mb-3 flex justify-center gap-2">
          {RATIOS.map((x) => (
            <button
              key={x.key}
              onClick={() => onRatio(x.key)}
              className={`no-select rounded-full px-4 py-1.5 text-xs font-black transition active:scale-95 ${
                ratio === x.key
                  ? 'bg-magenta text-on-accent'
                  : 'border border-line bg-card text-muted'
              }`}
            >
              {x.key === '9:16' ? 'story' : x.key}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <button
            onClick={download}
            disabled={loading}
            className="no-select flex-1 rounded-full border border-line bg-card py-3.5 text-base font-black text-paper transition active:scale-[0.98] disabled:opacity-40"
          >
            Save
          </button>
          <button
            onClick={share}
            disabled={loading}
            className="no-select flex-1 rounded-full bg-magenta py-3.5 text-base font-black text-on-accent transition active:scale-[0.98] disabled:opacity-40"
          >
            Share
          </button>
        </div>
      </div>
    </>
  );
}

// ---------- canvas rendering ----------

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image load failed'));
    img.src = src;
  });
}

/** Cell rectangles (fractions of the grid area) for each photo count. */
function templateFor(n: number): { x: number; y: number; w: number; h: number }[] {
  switch (n) {
    case 2:
      return [
        { x: 0, y: 0, w: 0.5, h: 1 },
        { x: 0.5, y: 0, w: 0.5, h: 1 },
      ];
    case 3:
      return [
        { x: 0, y: 0, w: 1, h: 0.56 },
        { x: 0, y: 0.56, w: 0.5, h: 0.44 },
        { x: 0.5, y: 0.56, w: 0.5, h: 0.44 },
      ];
    case 4:
      return [
        { x: 0, y: 0, w: 0.5, h: 0.5 },
        { x: 0.5, y: 0, w: 0.5, h: 0.5 },
        { x: 0, y: 0.5, w: 0.5, h: 0.5 },
        { x: 0.5, y: 0.5, w: 0.5, h: 0.5 },
      ];
    case 5:
      return [
        { x: 0, y: 0, w: 1, h: 0.5 },
        { x: 0, y: 0.5, w: 0.5, h: 0.25 },
        { x: 0.5, y: 0.5, w: 0.5, h: 0.25 },
        { x: 0, y: 0.75, w: 0.5, h: 0.25 },
        { x: 0.5, y: 0.75, w: 0.5, h: 0.25 },
      ];
    case 6:
      return Array.from({ length: 6 }, (_, i) => ({
        x: (i % 3) / 3,
        y: Math.floor(i / 3) / 2,
        w: 1 / 3,
        h: 0.5,
      }));
    case 7:
      return [
        { x: 0, y: 0, w: 1, h: 0.5 },
        ...Array.from({ length: 6 }, (_, i) => ({
          x: (i % 3) / 3,
          y: 0.5 + Math.floor(i / 3) * 0.25,
          w: 1 / 3,
          h: 0.25,
        })),
      ];
    case 8:
      return Array.from({ length: 8 }, (_, i) => ({
        x: (i % 4) / 4,
        y: Math.floor(i / 4) / 2,
        w: 0.25,
        h: 0.5,
      }));
    default:
      return Array.from({ length: 9 }, (_, i) => ({
        x: (i % 3) / 3,
        y: Math.floor(i / 3) / 3,
        w: 1 / 3,
        h: 1 / 3,
      }));
  }
}

function drawCollage(
  canvas: HTMLCanvasElement,
  imgs: HTMLImageElement[],
  group: GroupDetail,
  _ratioKey: RatioKey,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;

  const PAD = Math.round(W * 0.033);
  const GAP = Math.round(W * 0.012);
  const RADIUS = Math.round(W * 0.02);

  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, W, H);

  // header: group name + count
  const titleSize = Math.round(W * 0.055);
  const subSize = Math.round(W * 0.028);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 ${titleSize}px Inter, -apple-system, sans-serif`;
  ctx.fillText(group.name, PAD, PAD + titleSize);
  ctx.fillStyle = MUTED;
  ctx.font = `600 ${subSize}px Inter, -apple-system, sans-serif`;
  ctx.fillText(
    `${imgs.length} photo${imgs.length === 1 ? '' : 's'} · ${new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`,
    PAD,
    PAD + titleSize + subSize + Math.round(W * 0.02),
  );

  // grid area
  const headerH = PAD + titleSize + subSize + Math.round(W * 0.045);
  const footerH = Math.round(W * 0.1);
  const gx = PAD;
  const gy = headerH;
  const gw = W - PAD * 2;
  const gh = H - headerH - footerH;

  const cells = templateFor(Math.min(imgs.length, MAX_PICKS));
  imgs.slice(0, MAX_PICKS).forEach((img, i) => {
    const c = cells[i]!;
    const x = gx + c.x * gw + (c.x > 0 ? GAP / 2 : 0);
    const y = gy + c.y * gh + (c.y > 0 ? GAP / 2 : 0);
    const w = c.w * gw - (c.w < 1 ? GAP / 2 : 0);
    const h = c.h * gh - (c.h < 1 ? GAP / 2 : 0);
    drawCover(ctx, img, x, y, w, h, RADIUS);
  });

  // footer: dump. watermark, shaka on the right
  const fy = H - footerH + Math.round(footerH * 0.62);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 ${Math.round(W * 0.045)}px Inter, -apple-system, sans-serif`;
  const dotW = ctx.measureText('dump').width;
  ctx.fillText('dump', PAD, fy);
  ctx.fillStyle = MAGENTA;
  ctx.fillText('.', PAD + dotW, fy);
  ctx.fillStyle = MUTED;
  ctx.font = `600 ${Math.round(W * 0.03)}px Inter, -apple-system, sans-serif`;
  ctx.textAlign = 'right';
  ctx.fillText('🤙', W - PAD, fy);
  ctx.textAlign = 'left';
}

/** Rounded-rect clipped, object-cover draw (like CSS cover). */
function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
) {
  ctx.save();
  roundedPath(ctx, x, y, w, h, radius);
  ctx.clip();
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  ctx.restore();
}

function roundedPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
