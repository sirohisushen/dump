import type { CSSProperties } from 'react';

/**
 * Brand logo — the coded "d." mark from uireference.html: Inter Black "d" + dot
 * on an accent squircle (22.5% radius, mark at 72% of the tile). Inline SVG,
 * tinted live by the active theme: badge = accent, mark = ink.
 * - LogoMark: small badge (header lockup, banner tile)
 * - Logo: the lockup (badge + lowercase "dump" wordmark)
 * - LogoFull: hero size (splash / onboarding)
 */

const MARK_FONT = 'Inter, -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif';

function MarkSvg({
  size,
  className = '',
  style,
  ariaHidden = false,
}: {
  size: number;
  className?: string;
  style?: CSSProperties;
  ariaHidden?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      className={`no-select shrink-0 ${className}`}
      style={style}
      role={ariaHidden ? undefined : 'img'}
      aria-label={ariaHidden ? undefined : 'dump logo'}
      aria-hidden={ariaHidden || undefined}
    >
      <rect width="120" height="120" rx="27" fill="var(--color-magenta)" />
      {/* the mark sits at 72% of the tile, like uireference's .app-icon svg */}
      <g transform="translate(16.8 16.8) scale(0.72)">
        <text
          x="52"
          y="92"
          textAnchor="middle"
          fontFamily={MARK_FONT}
          fontSize="96"
          fontWeight="900"
          letterSpacing="-6"
          fill="var(--color-ink)"
        >
          d
        </text>
        <circle cx="92" cy="83" r="10.5" fill="var(--color-ink)" />
      </g>
    </svg>
  );
}

export function LogoMark({ size = 88, className = '' }: { size?: number; className?: string }) {
  return (
    <MarkSvg
      size={size}
      className={className}
      ariaHidden
      style={{ boxShadow: '0 6px 16px rgba(255, 30, 86, 0.4)', borderRadius: '22.5%' }}
    />
  );
}

export function Logo({ size = 28, className = '' }: { size?: number; className?: string }) {
  // baseuikit .lockup-tight: badge 38px @ 1.75rem type; scales from `size`
  const scale = size / 28;
  return (
    <span className={`inline-flex items-center ${className}`} style={{ gap: 9 * scale }}>
      <LogoMark size={38 * scale} />
      <span
        className="font-black tracking-tighter text-paper"
        style={{ fontSize: 1.75 * scale + 'rem' }}
      >
        dump
      </span>
    </span>
  );
}

/** The full "d." badge for hero moments. */
export function LogoFull({ size = 96, className = '' }: { size?: number; className?: string }) {
  return (
    <MarkSvg
      size={size}
      className={`rounded-[22.5%] shadow-[0_10px_24px_rgba(255,30,86,0.4)] ${className}`}
    />
  );
}
