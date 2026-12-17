import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronLeft } from 'lucide-react';
import { supabase } from '../lib/supabase';

const KINDS = [
  { key: 'bug', label: 'bug' },
  { key: 'idea', label: 'idea' },
  { key: 'review', label: 'review' },
  { key: 'other', label: 'anything' },
] as const;
type Kind = (typeof KINDS)[number]['key'];

/** /review — tell us anything: bugs, ideas, love, hate. Stored raw. */
export function Review() {
  const [kind, setKind] = useState<Kind>('bug');
  const [body, setBody] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');

  async function send() {
    const text = body.trim();
    if (!text || state === 'sending') return;
    setState('sending');
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const { error } = await supabase.from('feedback').insert({
        user_id: user?.id ?? null,
        kind,
        body: text.slice(0, 2000),
        page: window.location.pathname,
      });
      if (error) throw error;
      setState('sent');
      setBody('');
    } catch {
      setState('error');
    }
  }

  return (
    <div className="safe-top safe-bottom min-h-dvh bg-ink px-6">
      <header className="flex h-14 items-center gap-1">
        <Link
          to="/"
          aria-label="Back"
          className="no-select grid size-9 place-items-center rounded-full text-muted transition active:scale-90"
        >
          <ChevronLeft size={22} strokeWidth={2.5} />
        </Link>
        <h1 className="text-base font-black tracking-tight">review</h1>
      </header>

      <main className="mx-auto max-w-md pt-4">
        <p className="text-sm leading-relaxed text-muted">
          Found something broken? Want a feature? Hate the magenta? Say it:
          this goes straight to us, raw.
        </p>

        {state === 'sent' ? (
          <div className="mt-10 flex flex-col items-center gap-3 text-center">
            <span className="grid size-16 place-items-center rounded-full bg-magenta text-3xl text-on-accent">
              <Check size={30} strokeWidth={3} />
            </span>
            <p className="text-lg font-black">got it 🤙</p>
            <p className="text-sm text-muted">Thanks, we read everything.</p>
            <button
              onClick={() => setState('idle')}
              className="no-select mt-2 rounded-full border border-line px-4 py-2 text-xs font-bold text-paper/80 transition active:scale-95"
            >
              send another
            </button>
          </div>
        ) : (
          <>
            <div className="mt-5 flex gap-2">
              {KINDS.map((k) => (
                <button
                  key={k.key}
                  onClick={() => setKind(k.key)}
                  className={`no-select rounded-full px-4 py-1.5 text-xs font-black transition active:scale-95 ${
                    kind === k.key
                      ? 'bg-magenta text-on-accent'
                      : 'border border-line bg-card text-muted'
                  }`}
                >
                  {k.label}
                </button>
              ))}
            </div>

            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={2000}
              rows={6}
              placeholder={
                kind === 'bug'
                  ? 'what happened, and what did you expect?'
                  : kind === 'idea'
                    ? 'what should dump do?'
                    : kind === 'review'
                      ? 'how was it? be honest.'
                      : 'go ahead…'
              }
              className="mt-3 w-full resize-none rounded-2xl border border-line bg-card px-5 py-4 text-sm outline-none placeholder:text-muted focus:border-magenta"
            />
            <p className="mt-1 text-right text-[0.65rem] tabular-nums text-muted">
              {body.length}/2000
            </p>

            {state === 'error' && (
              <p className="text-sm text-coral">
                Could not send. Check your connection and try again.
              </p>
            )}

            <button
              onClick={() => void send()}
              disabled={!body.trim() || state === 'sending'}
              className="no-select mt-3 w-full rounded-full bg-magenta py-3.5 text-base font-black text-on-accent transition active:scale-[0.98] disabled:opacity-40"
            >
              {state === 'sending' ? 'sending…' : 'send it 🤙'}
            </button>
          </>
        )}
      </main>
    </div>
  );
}
