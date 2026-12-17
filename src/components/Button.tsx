import { type ButtonHTMLAttributes, type ReactNode } from 'react';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'ghost';
  children: ReactNode;
};

/** The one button. Brand-styled per baseuikit.html. */
export function Button({
  variant = 'primary',
  className = '',
  children,
  ...rest
}: ButtonProps) {
  const base =
    'no-select inline-flex w-full items-center justify-center gap-2 rounded-2xl ' +
    'px-5 py-3.5 text-[0.95rem] font-bold transition active:scale-[0.97] ' +
    'disabled:pointer-events-none disabled:opacity-40';

  const styles =
    variant === 'primary'
      ? 'bg-magenta text-on-accent shadow-[0_12px_32px_rgba(255,30,86,0.34)] hover:bg-magenta-deep'
      : 'border border-line bg-card text-paper hover:bg-surface';

  return (
    <button className={`${base} ${styles} ${className}`} {...rest}>
      {children}
    </button>
  );
}
