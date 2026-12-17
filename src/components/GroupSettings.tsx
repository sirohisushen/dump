import { useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  Link2,
  Lock,
  LogOut,
  Pencil,
  Trash2,
  Users,
} from 'lucide-react';
import {
  deleteGroup,
  leaveGroup,
  setGroupAllowGuests,
  setGroupName,
  setGroupPin,
  type GroupDetail,
  type GroupRole,
} from '../lib/groups';

/**
 * Group settings: everything about this dump in one place —
 * Pinterest-style sectioned rows, Snapchat-style big identity tile.
 * Owner rows edit inline; members see values read-only.
 */
export function GroupSettings({
  group,
  role,
  onClose,
  onOpenSquad,
  onGroupUpdated,
  onGone,
}: {
  group: GroupDetail;
  role: GroupRole;
  onClose: () => void;
  onOpenSquad: () => void;
  onGroupUpdated: (patch: Partial<GroupDetail>) => void;
  onGone: () => void;
}) {
  const isOwner = role === 'owner';
  const invite = `${window.location.origin}/g/${group.id}`;

  const [name, setName] = useState(group.name);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [allowGuests, setAllowGuestsLocal] = useState(group.allowGuests);
  const [pin, setPin] = useState(group.pinCode);
  const [pinEditing, setPinEditing] = useState(false);
  const [pinDraft, setPinDraft] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  async function saveName() {
    const next = nameDraft.trim().slice(0, 40);
    if (!next || next === name) return setEditingName(false);
    setBusy(true);
    try {
      await setGroupName(group.id, next);
      setName(next);
      onGroupUpdated({ name: next });
      setEditingName(false);
    } catch {
      /* keep editing on failure */
    } finally {
      setBusy(false);
    }
  }

  async function savePin(value: string | null) {
    if (value !== null && !/^\d{4}$/.test(value)) return;
    setBusy(true);
    try {
      await setGroupPin(group.id, value);
      setPin(value);
      onGroupUpdated({ pinCode: value, hasPin: value !== null });
      setPinEditing(false);
      setPinDraft('');
    } catch {
      /* keep the old pin */
    } finally {
      setBusy(false);
    }
  }

  async function toggleGuests() {
    const next = !allowGuests;
    setAllowGuestsLocal(next); // optimistic
    try {
      await setGroupAllowGuests(group.id, next);
      onGroupUpdated({ allowGuests: next });
    } catch {
      setAllowGuestsLocal(!next); // revert
    }
  }

  async function copyInvite() {
    await navigator.clipboard.writeText(invite);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function leave() {
    if (!confirm('Leave this group? Your photos stay behind.')) return;
    setBusy(true);
    try {
      await leaveGroup(group.id);
      onGone();
    } catch {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm(`Delete "${name}" and every photo in it? This cannot be undone.`)) return;
    setBusy(true);
    try {
      await deleteGroup(group.id);
      onGone();
    } catch {
      setBusy(false);
    }
  }

  return (
    <div className="page-in fixed inset-0 z-50 overflow-y-auto bg-ink">
      <header className="safe-top sticky top-0 z-10 flex items-center gap-1 border-b border-line bg-ink/85 px-3 py-2.5 backdrop-blur-lg">
        <button
          onClick={onClose}
          aria-label="Back to group"
          className="no-select grid size-9 place-items-center rounded-full text-muted transition active:scale-90"
        >
          <ChevronLeft size={22} strokeWidth={2.5} />
        </button>
        <h1 className="text-base font-black tracking-tight">settings</h1>
      </header>

      {/* identity tile */}
      <div className="flex flex-col items-center px-6 pb-5 pt-7">
        <div className="no-select grid size-20 place-items-center rounded-3xl bg-magenta text-3xl font-black text-on-accent shadow-[0_16px_40px_rgba(255,30,86,0.35)]">
          {name.charAt(0).toUpperCase()}
        </div>
        <p className="mt-3 max-w-xs text-center text-lg font-black tracking-tight">{name}</p>
        <p className="text-xs text-muted">
          {isOwner ? 'you host this dump' : role === 'guest' ? 'you are a guest here' : 'member'}
        </p>
      </div>

      <Section label="group">
        <Row
          icon={<Pencil size={17} strokeWidth={2.5} />}
          label="name"
          value={name}
          onClick={isOwner ? () => { setNameDraft(name); setEditingName(true); } : undefined}
        />
        {editingName && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void saveName();
            }}
            className="flex items-center gap-2 border-t border-line px-4 py-3 pl-14"
          >
            <input
              autoFocus
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              maxLength={40}
              className="min-w-0 flex-1 rounded-full border border-line bg-card px-4 py-2 text-sm outline-none focus:border-magenta"
            />
            <button
              type="submit"
              disabled={busy || !nameDraft.trim()}
              className="no-select grid size-9 shrink-0 place-items-center rounded-full bg-magenta text-on-accent transition active:scale-90 disabled:opacity-40"
              aria-label="Save name"
            >
              <Check size={15} strokeWidth={3} />
            </button>
          </form>
        )}
        <Row
          icon={<Users size={17} strokeWidth={2.5} />}
          label="the squad"
          value="who is in"
          onClick={() => {
            onClose();
            onOpenSquad();
          }}
          chevron
        />
      </Section>

      <Section label="invite">
        <Row
          icon={<Link2 size={17} strokeWidth={2.5} />}
          label="invite link"
          value={invite.replace(/^https?:\/\//, '')}
          onClick={() => void copyInvite()}
          right={
            copied ? (
              <Check size={16} strokeWidth={3} className="shrink-0 text-magenta" />
            ) : (
              <Copy size={16} strokeWidth={2.5} className="shrink-0 text-muted" />
            )
          }
        />
      </Section>

      <Section label="privacy">
        <Row
          icon={<Lock size={17} strokeWidth={2.5} />}
          label="pin"
          value={pin ?? 'none'}
          onClick={isOwner ? () => { setPinDraft(pin ?? ''); setPinEditing((v) => !v); } : undefined}
          chevron={isOwner}
        />
        {pinEditing && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void savePin(pinDraft.trim());
            }}
            className="flex items-center gap-2 border-t border-line px-4 py-3 pl-14"
          >
            <input
              autoFocus
              inputMode="numeric"
              value={pinDraft}
              onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="1234"
              className="min-w-0 flex-1 rounded-full border border-line bg-card px-4 py-2 text-center text-sm font-black tracking-[0.3em] outline-none placeholder:tracking-normal placeholder:text-muted focus:border-magenta"
            />
            <button
              type="submit"
              disabled={!/^\d{4}$/.test(pinDraft.trim()) || busy}
              className="no-select grid size-9 shrink-0 place-items-center rounded-full bg-magenta text-on-accent transition active:scale-90 disabled:opacity-40"
              aria-label="Save PIN"
            >
              <Check size={15} strokeWidth={3} />
            </button>
            {pin && (
              <button
                type="button"
                onClick={() => void savePin(null)}
                disabled={busy}
                className="no-select rounded-full border border-line px-3 py-2 text-xs font-bold text-coral transition active:scale-95"
              >
                remove
              </button>
            )}
          </form>
        )}
        <Row
          icon={<Eye size={17} strokeWidth={2.5} />}
          label="guests with the link"
          value={allowGuests ? 'can view & upload' : 'must sign up'}
          right={
            <Toggle
              on={allowGuests}
              disabled={!isOwner}
              onChange={() => void toggleGuests()}
            />
          }
        />
        <p className="px-4 pb-3 pl-14 pt-1 text-[0.7rem] leading-relaxed text-muted">
          Guests open the link and dump photos without signing up. Turn off to
          keep this dump members-only.
        </p>
      </Section>

      <Section label={isOwner ? 'danger zone' : 'membership'}>
        {isOwner ? (
          <Row
            icon={<Trash2 size={17} strokeWidth={2.5} />}
            label="delete group"
            value="everything goes"
            danger
            onClick={() => void remove()}
          />
        ) : (
          <Row
            icon={<LogOut size={17} strokeWidth={2.5} />}
            label="leave group"
            value="your photos stay"
            danger
            onClick={() => void leave()}
          />
        )}
      </Section>

      <p className="pb-10 pt-2 text-center text-[0.65rem] text-muted">
        dump 🤙, everything here is only for this squad
      </p>
    </div>
  );
}

// ---------- pieces ----------

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section className="mx-4 mb-5">
      <p className="mb-1.5 pl-1 text-[0.6rem] font-black uppercase tracking-[0.25em] text-muted">
        {label}
      </p>
      <div className="overflow-hidden rounded-2xl border border-line bg-card/60">
        {children}
      </div>
    </section>
  );
}

function Row({
  icon,
  label,
  value,
  onClick,
  right,
  chevron,
  danger,
}: {
  icon: React.ReactNode;
  label: string;
  value?: string;
  onClick?: () => void;
  right?: React.ReactNode;
  chevron?: boolean;
  danger?: boolean;
}) {
  const inner = (
    <>
      <span
        className={`grid size-9 shrink-0 place-items-center rounded-xl ${
          danger ? 'bg-coral/15 text-coral' : 'bg-card text-paper/80'
        }`}
      >
        {icon}
      </span>
      <span className={`min-w-0 flex-1 text-sm font-bold ${danger ? 'text-coral' : ''}`}>
        {label}
      </span>
      {value && (
        <span
          className={`max-w-40 truncate text-xs ${danger ? 'text-coral/70' : 'text-muted'}`}
        >
          {value}
        </span>
      )}
      {right}
      {chevron && <ChevronRight size={16} className="shrink-0 text-muted" />}
    </>
  );
  const cls = 'flex w-full items-center gap-3 px-4 py-3 text-left transition active:bg-card';
  return onClick ? (
    <button onClick={onClick} className={`no-select ${cls}`}>
      {inner}
    </button>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

function Toggle({
  on,
  onChange,
  disabled,
}: {
  on: boolean;
  onChange: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={onChange}
      className={`no-select h-6.5 w-11 shrink-0 rounded-full p-0.5 transition ${
        on ? 'bg-magenta' : 'bg-line'
      } ${disabled ? 'opacity-50' : ''}`}
    >
      <span
        className={`block size-5 rounded-full bg-white shadow transition-transform ${
          on ? 'translate-x-[18px]' : 'translate-x-0'
        }`}
      />
    </button>
  );
}
