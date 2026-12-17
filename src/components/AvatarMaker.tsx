import {
  dicebearUrl,
  DICEBEAR_STYLES,
  randomAvatarSeed,
  type DiceSpec,
} from '../lib/profile';
import { haptic } from '../lib/haptics';

/** color presets — hex without '#', as dicebear expects */
const SKINS = ['f7d9c4', 'ffdbac', 'f2c99b', 'e8b183', 'c98e5f', 'a3663d', '7c4a2a', '5a341d'];
const HAIRS = ['1a1a1a', '2c1b0e', '4a2c12', '7b4a12', 'd99e45', 'f5f5f5', '6e6e6e', 'b03030'];
const BGS = ['b6e3f4', 'c0aede', 'd1d4f9', 'ffd5dc', 'ffdfbf', 'ffeaa7', 'd4f4dd', 'f3d1f4'];

function Swatches({
  colors,
  active,
  onPick,
}: {
  colors: string[];
  active?: string;
  onPick: (hex: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {colors.map((hex) => (
        <button
          key={hex}
          onClick={() => {
            haptic.light();
            onPick(hex);
          }}
          aria-label={`color ${hex}`}
          className={`no-select size-6 rounded-full transition active:scale-90 ${
            active === hex ? 'ring-2 ring-magenta ring-offset-2 ring-offset-card' : 'ring-1 ring-line'
          }`}
          style={{ background: `#${hex}` }}
        />
      ))}
    </div>
  );
}

/**
 * The avatar maker: style, seed, skin tone, hair color, background,
 * glasses, earrings — live preview. Used in onboarding and profile.
 * Knobs the current style doesn't have are simply ignored by dicebear.
 */
export function AvatarMaker({
  spec,
  onChange,
}: {
  spec: DiceSpec;
  onChange: (next: DiceSpec) => void;
}) {
  const patch = (part: Partial<DiceSpec>) => onChange({ ...spec, ...part });

  return (
    <div className="flex w-full max-w-80 flex-col gap-3.5 rounded-card border border-line bg-card p-4">
      {/* live preview + seed */}
      <div className="flex items-center gap-3.5">
        <img
          src={dicebearUrl(spec.style, spec.seed, spec)}
          alt="Your avatar"
          className="size-20 shrink-0 rounded-full border-2 border-line bg-surface object-cover"
        />
        <div className="min-w-0 flex-1">
          <input
            value={spec.seed}
            onChange={(e) => patch({ seed: e.target.value.slice(0, 24) })}
            maxLength={24}
            placeholder="your word"
            aria-label="Avatar seed"
            className="w-full min-w-0 rounded-xl border border-line bg-ink px-3 py-2 text-sm outline-none placeholder:text-muted focus:border-magenta"
          />
          <button
            onClick={() => {
              haptic.tap();
              patch({ seed: randomAvatarSeed() });
            }}
            className="no-select mt-1.5 rounded-full bg-ink px-3 py-1 text-[0.7rem] font-bold text-paper ring-1 ring-line transition active:scale-95"
          >
            🎲 random seed
          </button>
        </div>
      </div>

      {/* style */}
      <div>
        <p className="mb-1.5 text-[0.6rem] font-black uppercase tracking-[0.2em] text-muted">style</p>
        <div className="no-scrollbar -mx-0.5 flex gap-1.5 overflow-x-auto px-0.5 pb-0.5">
          {DICEBEAR_STYLES.map((s) => (
            <button
              key={s.key}
              onClick={() => {
                haptic.light();
                patch({ style: s.key });
              }}
              aria-label={`${s.label} style`}
              className={`no-select shrink-0 rounded-full transition active:scale-95 ${
                spec.style === s.key ? 'ring-2 ring-magenta' : ''
              }`}
            >
              <img
                src={dicebearUrl(s.key, spec.seed, spec)}
                alt=""
                loading="lazy"
                className="size-10 rounded-full bg-surface object-cover"
              />
            </button>
          ))}
        </div>
      </div>

      {/* skin tone */}
      <div>
        <p className="mb-1.5 text-[0.6rem] font-black uppercase tracking-[0.2em] text-muted">skin</p>
        <Swatches colors={SKINS} active={spec.skin} onPick={(skin) => patch({ skin })} />
      </div>

      {/* hair */}
      <div>
        <p className="mb-1.5 text-[0.6rem] font-black uppercase tracking-[0.2em] text-muted">hair</p>
        <Swatches colors={HAIRS} active={spec.hair} onPick={(hair) => patch({ hair })} />
      </div>

      {/* background */}
      <div>
        <p className="mb-1.5 text-[0.6rem] font-black uppercase tracking-[0.2em] text-muted">backdrop</p>
        <Swatches colors={BGS} active={spec.bg} onPick={(bg) => patch({ bg })} />
      </div>

      {/* extras */}
      <div className="flex gap-2">
        {(
          [
            { key: 'glasses', label: '👓 glasses' },
            { key: 'earrings', label: '✨ earrings' },
          ] as const
        ).map(({ key, label }) => {
          const on = spec[key] === true;
          return (
            <button
              key={key}
              onClick={() => {
                haptic.light();
                patch({ [key]: !on });
              }}
              className={`no-select flex-1 rounded-full px-3 py-2 text-xs font-bold transition active:scale-95 ${
                on ? 'bg-magenta text-on-accent' : 'bg-ink text-muted ring-1 ring-line'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
