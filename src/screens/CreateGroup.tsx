import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { createGroup } from '../lib/groups';

/** Create a group: name + optional 4-digit PIN. */
export function CreateGroup() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [pinEnabled, setPinEnabled] = useState(false);
  const [pin, setPin] = useState('');
  const [allowGuests, setAllowGuests] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pinValid = !pinEnabled || /^[0-9]{4}$/.test(pin);

  async function handleCreate() {
    if (!name.trim() || !pinValid) return;
    setBusy(true);
    setError(null);
    try {
      const groupId = await createGroup(
        name.trim().slice(0, 60),
        pinEnabled ? pin : null,
        allowGuests,
      );
      navigate(`/g/${groupId}`, { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
      setBusy(false);
    }
  }

  return (
    <div className="safe-top safe-bottom flex min-h-dvh flex-col px-6">
      <header className="flex h-14 items-center">
        <button
          onClick={() => navigate(-1)}
          className="no-select -ml-2 px-2 py-1 text-[0.95rem] text-muted"
        >
          Back
        </button>
      </header>

      <main className="flex flex-1 flex-col justify-center gap-6 pb-28">
        <div className="space-y-2">
          <h1 className="text-3xl font-black tracking-tight">New dump</h1>
          <p className="text-[0.95rem] text-muted">
            One group per hangout — trip, party, dinner. Share the link, everyone
            drops their pics.
          </p>
        </div>

        <div className="space-y-2">
          <label htmlFor="group-name" className="text-sm font-bold text-muted">
            Name
          </label>
          <input
            id="group-name"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            placeholder="e.g. Goa trip 🌴"
            className="w-full rounded-2xl border border-line bg-card px-5 py-3.5 text-[0.95rem] outline-none placeholder:text-muted focus:border-magenta"
          />
        </div>

        <div className="space-y-3">
          <button
            type="button"
            onClick={() => setPinEnabled((v) => !v)}
            className="flex w-full items-center justify-between rounded-2xl border border-line bg-card px-5 py-4 text-left"
          >
            <span>
              <span className="block font-bold">4-digit PIN</span>
              <span className="block text-sm text-muted">
                Only people with the PIN can join
              </span>
            </span>
            <span
              aria-hidden
              className={`relative h-7 w-12 shrink-0 rounded-full transition ${
                pinEnabled ? 'bg-magenta' : 'bg-line'
              }`}
            >
              <span
                className={`absolute top-1 size-5 rounded-full bg-paper transition-all ${
                  pinEnabled ? 'left-6' : 'left-1'
                }`}
              />
            </span>
          </button>

          {pinEnabled && (
            <input
              autoFocus
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              inputMode="numeric"
              autoComplete="off"
              placeholder="••••"
              aria-label="4-digit PIN"
              className="w-full rounded-2xl border border-line bg-card px-5 py-3.5 text-center text-2xl font-black tracking-[0.5em] outline-none placeholder:tracking-[0.5em] placeholder:text-muted focus:border-magenta"
            />
          )}

          <button
            type="button"
            onClick={() => setAllowGuests((v) => !v)}
            className="flex w-full items-center justify-between rounded-2xl border border-line bg-card px-5 py-4 text-left"
          >
            <span>
              <span className="block font-bold">Allow guests</span>
              <span className="block text-sm text-muted">
                {allowGuests
                  ? `Anyone with the link${pinEnabled ? ' and PIN' : ''} can view and upload photos & videos`
                  : 'Only signed-up members can view and upload'}
              </span>
            </span>
            <span
              aria-hidden
              className={`relative h-7 w-12 shrink-0 rounded-full transition ${
                allowGuests ? 'bg-magenta' : 'bg-line'
              }`}
            >
              <span
                className={`absolute top-1 size-5 rounded-full bg-paper transition-all ${
                  allowGuests ? 'left-6' : 'left-1'
                }`}
              />
            </span>
          </button>
        </div>

        {error && (
          <p className="rounded-xl bg-card px-4 py-3 text-sm text-coral">{error}</p>
        )}

        <Button
          onClick={handleCreate}
          disabled={busy || !name.trim() || !pinValid}
          className="mt-2"
        >
          {busy ? 'Creating…' : 'Create group'}
        </Button>
      </main>
    </div>
  );
}
