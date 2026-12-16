/**
 * Brand logo, straight from baseuikit:
 * - ShakaMark: 🤙 on a magenta squircle (the app icon mark)
 * - Logo: the tight wordmark lockup (badge + lowercase "dump")
 */

export function ShakaMark({ size = 88, className = '' }: { size?: number; className?: string }) {
  const scale = size / 88;
  return (
    <span
      aria-hidden
      className={`no-select grid shrink-0 place-items-center bg-magenta ${className}`}
      style={{
        width: size,
        height: size,
        borderRadius: 24 * scale,
        fontSize: 2.9 * scale + 'rem',
        boxShadow: `0 10px 24px rgba(255, 30, 86, 0.4)`,
      }}
    >
      🤙
    </span>
  );
}

export function Logo({ size = 28, className = '' }: { size?: number; className?: string }) {
  // baseuikit .lockup-tight: badge 38px @ 1.75rem type; scales from `size`
  const scale = size / 28;
  return (
    <span className={`inline-flex items-center ${className}`} style={{ gap: 9 * scale }}>
      <span
        aria-hidden
        className="no-select grid shrink-0 place-items-center bg-magenta"
        style={{
          width: 38 * scale,
          height: 38 * scale,
          borderRadius: 11 * scale,
          fontSize: 1.3 * scale + 'rem',
          boxShadow: `0 6px 16px rgba(255, 30, 86, 0.4)`,
        }}
      >
        🤙
      </span>
      <span
        className="font-black tracking-tighter text-paper"
        style={{ fontSize: 1.75 * scale + 'rem' }}
      >
        dump
      </span>
    </span>
  );
}
