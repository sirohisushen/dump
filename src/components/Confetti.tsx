import { useEffect, useState } from 'react';

const COLORS = ['#FF1E56', '#FF4D6D', '#FF8FA3', '#FFFFFF', '#FFD166'];
const PARTICLE_COUNT = 26;

type Particle = {
  id: number;
  left: string;
  color: string;
  size: number;
  dx: string;
  rot: string;
  duration: string;
  delay: string;
  round: boolean;
};

/**
 * Zero-dependency brand confetti. Bursts from the top on `burstKey` change;
 * particles are plain divs animated with GPU-composited CSS transforms and
 * removed from the DOM as soon as they land.
 */
export function Confetti({ burstKey }: { burstKey: number }) {
  const [particles, setParticles] = useState<Particle[]>([]);

  useEffect(() => {
    if (burstKey === 0) return;
    const batch: Particle[] = Array.from({ length: PARTICLE_COUNT }, (_, i) => ({
      id: burstKey * 1000 + i,
      left: `${Math.random() * 100}%`,
      color: COLORS[Math.floor(Math.random() * COLORS.length)] ?? '#FF1E56',
      size: 6 + Math.random() * 6,
      dx: `${(Math.random() - 0.5) * 40}vw`,
      rot: `${Math.random() > 0.5 ? '' : '-'}${360 + Math.random() * 540}deg`,
      duration: `${1.6 + Math.random() * 1.2}s`,
      delay: `${Math.random() * 0.25}s`,
      round: Math.random() > 0.6,
    }));
    setParticles(batch);
    const t = setTimeout(() => setParticles([]), 3200);
    return () => clearTimeout(t);
  }, [burstKey]);

  if (particles.length === 0) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[70] overflow-hidden">
      {particles.map((p) => (
        <span
          key={p.id}
          className="confetti-particle"
          style={{
            left: p.left,
            width: p.size,
            height: p.size * (p.round ? 1 : 0.5),
            background: p.color,
            borderRadius: p.round ? '50%' : '2px',
            animationDuration: p.duration,
            animationDelay: p.delay,
            ['--dx' as string]: p.dx,
            ['--rot' as string]: p.rot,
          }}
        />
      ))}
    </div>
  );
}

const CELEBRATION_LINES = [
  'fresh dumps just landed 🤙',
  'the group is being fed 📸',
  'new stuff. go look 👀',
  'dump alert 💥',
  'somebody was there 🫢',
  'incoming memories 🎞️',
];

/** Short-lived celebration toast, top-center under the header. */
export function CelebrationToast({ message }: { message: string }) {
  return (
    <div className="toast-in pointer-events-none fixed inset-x-6 top-20 z-[60] mx-auto w-fit max-w-full">
      <p className="rounded-full border border-line bg-card/95 px-5 py-2.5 text-sm font-bold shadow-[0_12px_32px_rgba(0,0,0,0.5)] backdrop-blur-lg">
        {message}
      </p>
    </div>
  );
}

export function randomCelebration(): string {
  return CELEBRATION_LINES[Math.floor(Math.random() * CELEBRATION_LINES.length)] ?? '🤙';
}
