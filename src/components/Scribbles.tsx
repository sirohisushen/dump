/**
 * Hand-drawn scribbles, matching the user's reference sheet:
 * thin pen, loose double-stroke circles, sketchy arrows, starbursts,
 * hearts. All paths use pathLength=1 + the .scribble CSS class so they
 * animate with a draw-in stroke.
 */

type S = { className?: string; style?: React.CSSProperties };

const P = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', pathLength: 1 } as const;

/** Loose double-pass circle that doesn't quite close. */
export function ScribbleCircle({ className, style }: S) {
  return (
    <svg viewBox="0 0 100 100" className={`scribble ${className ?? ''}`} style={style} aria-hidden>
      <path {...P} strokeWidth={3} d="M62 8 C30 4 8 26 10 52 C12 80 44 94 72 82 C96 72 96 34 76 18 C60 6 26 8 16 28" />
      <path {...P} strokeWidth={2} opacity={0.55} d="M70 14 C40 8 14 32 16 56 C18 82 50 92 74 78" />
    </svg>
  );
}

/** Sketchy arrow with a double-stroke head, pointing right. */
export function ScribbleArrow({ className, style }: S) {
  return (
    <svg viewBox="0 0 100 100" className={`scribble ${className ?? ''}`} style={style} aria-hidden>
      <path {...P} strokeWidth={3.5} d="M6 58 C30 48 58 46 84 50" />
      <path {...P} strokeWidth={3.5} d="M66 34 C74 42 80 46 86 50 C76 56 68 62 62 70" />
      <path {...P} strokeWidth={2} opacity={0.5} d="M10 64 C34 54 60 52 84 54" />
    </svg>
  );
}

/** Starburst rays, uneven lengths like the reference sheet. */
export function ScribbleBurst({ className, style }: S) {
  const rays = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    const r1 = 22;
    const r2 = 34 + ((i * 7) % 14);
    return {
      x1: 50 + Math.cos(a) * r1,
      y1: 50 + Math.sin(a) * r1,
      x2: 50 + Math.cos(a) * r2,
      y2: 50 + Math.sin(a) * r2,
    };
  });
  return (
    <svg viewBox="0 0 100 100" className={`scribble ${className ?? ''}`} style={style} aria-hidden>
      {rays.map((r, i) => (
        <path
          key={i}
          {...P}
          strokeWidth={2.5}
          d={`M${r.x1.toFixed(1)} ${r.y1.toFixed(1)} L${r.x2.toFixed(1)} ${r.y2.toFixed(1)}`}
        />
      ))}
    </svg>
  );
}

/** Loose heart, single overshooting stroke. */
export function ScribbleHeart({ className, style }: S) {
  return (
    <svg viewBox="0 0 100 100" className={`scribble ${className ?? ''}`} style={style} aria-hidden>
      <path
        {...P}
        strokeWidth={3.5}
        d="M50 84 C30 66 10 50 12 32 C14 16 34 12 44 24 C48 29 50 34 50 38 C50 33 54 26 62 22 C76 16 90 28 86 44 C82 60 64 72 52 84"
      />
      <path {...P} strokeWidth={2} opacity={0.5} d="M50 80 C34 66 18 52 20 36" />
    </svg>
  );
}

/** Bouncy squiggle underline. */
export function ScribbleUnderline({ className, style }: S) {
  return (
    <svg viewBox="0 0 100 24" className={`scribble ${className ?? ''}`} style={style} aria-hidden>
      <path {...P} strokeWidth={3.5} d="M4 14 C12 4 18 20 26 12 C34 4 40 20 48 12 C56 4 62 20 70 12 C78 4 84 18 96 10" />
    </svg>
  );
}
