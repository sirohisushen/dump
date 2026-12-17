/**
 * Brand logo, from the final hand-drawn logo (scripts/final-logo.png).
 * Everything shows the FULL image, just scaled — no crops:
 * - LogoMark: small badge (header lockup, banner tile)
 * - Logo: the lockup (badge + lowercase "dump" wordmark)
 * - LogoFull: hero size (splash / onboarding)
 */

export function LogoMark({ size = 88, className = '' }: { size?: number; className?: string }) {
  const scale = size / 88;
  return (
    <img
      src="/logo.png"
      alt=""
      aria-hidden
      className={`no-select shrink-0 object-contain ${className}`}
      style={{
        width: size,
        height: size,
        borderRadius: 24 * scale,
        boxShadow: '0 6px 16px rgba(255, 30, 86, 0.4)',
      }}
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

/** The full hand-drawn logo (bin + DUMP wordmark) for hero moments. */
export function LogoFull({ size = 96, className = '' }: { size?: number; className?: string }) {
  return (
    <img
      src="/logo.png"
      alt="dump"
      className={`no-select rounded-[24%] shadow-[0_10px_24px_rgba(255,30,86,0.4)] ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
