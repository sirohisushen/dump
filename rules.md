# rules.md

General engineering rules for every agent and human working in this repo.
These are defaults — follow them unless an explicit task instruction says otherwise.

---

## 1. Verify before writing

- **Read the actual configuration before writing code that depends on it.**
  Never assume env vars, feature flags, package versions, framework config, or
  file structure. Open the file / run the command / check the schema first.
- **Supabase (and any external service): cross-check the live settings first.**
  Before writing any code that touches Supabase, verify against the real state:
  - Actual table/column names and types (via migrations, introspection, or dashboard — not memory or guesswork).
  - RLS policies actually enabled and covering the tables being queried.
  - Auth providers, redirect URLs, and JWT claims in use.
  - Edge function names, storage buckets, and their actual config.
  Never invent a table, column, RPC, or policy name. If it can't be verified, flag it — don't guess.
- Check how existing code solves a similar problem before inventing a new pattern.

## 2. No sloppy code, no rushed code

- **Correctness beats cleverness.** Simple, obvious code over smart, dense code.
- No leftover debug logs, dead code, commented-out blocks, or `// TODO` without a ticket/reason.
- No magic strings or numbers — name them, centralize them.
- Match the existing codebase style: naming, folder layout, state management, error handling.
- Complete the task, don't half-wire it: no stubs left where a real implementation was requested, no unused imports/params/vars.
- If a shortcut is truly necessary to ship, it must be explicit: `// TECH DEBT: <why> <issue/link>` — and it must be rare, never the norm.

## 3. No unnecessary technical debt

- New abstractions only when there's real duplication or a proven need — not speculatively.
- Don't fork behavior: one source of truth per concept (types, constants, helpers, config).
- Dependencies: only add a package when the cost of writing it is clearly higher than maintaining the dep. Prefer zero-new-deps.
- Don't fix symptoms. If a bug appears, find the root cause; patching over it creates debt silently.
- Migrations/schema changes must be additive or explicitly planned — no silent breaking changes.

## 4. No stupid vulnerabilities

- **Never trust input** — validate on the server regardless of client validation (zod/valibot or equivalent, or Postgres constraints).
- **SQL**: parameterized queries only, always. No string-built SQL, ever.
- **Secrets**: never hardcoded, never committed, never logged, never sent to the client. Env vars / secret manager only. `.env` in `.gitignore`.
- **Auth/authz**: check authorization server-side on every protected operation. Client-side checks are UX, not security.
- **Supabase specifically**: RLS is the security boundary — every table with sensitive data has policies; `service_role` key never reaches the client; verify policies exist for new tables before shipping code that queries them.
- XSS: never inject raw HTML from user content; escape or sanitize (no `dangerouslySetInnerHTML` / `innerHTML` with untrusted data).
- CSRF, open redirects, path traversal, IDOR: consider each on any endpoint taking user input or identifiers.
- Handle errors and failures explicitly — no swallowed errors, no empty catch blocks.
- Keep deps updated; never pin to a version with a known critical CVE without noting it.

## 5. UI/UX consistency & brand consistency

- Use the existing design system / component library. Do not hand-roll a one-off component when an existing one fits.
- Follow existing spacing, typography, color, radius, and icon conventions — pull from shared tokens/CSS variables, not hardcoded values.
- Brand: correct logo assets, correct brand colors, consistent voice/tone in copy. Never paraphrase brand names or invent styling.
- Interactive states are not optional: hover, focus (visible focus rings), active, disabled, loading, empty, and error states for every interactive element.
- Responsive: every UI change must work at mobile, tablet, and desktop breakpoints.
- Accessibility is part of consistency: semantic HTML, labels on inputs, alt text, keyboard navigability, adequate contrast.
- Consistent feedback: toasts/loading spinners confirm actions the same way everywhere; destructive actions get confirmation.

## 6. Speed is a priority (user-perceived and delivery)

- **Perceived performance first**: optimistic UI where safe, skeletons/spinners for anything >100ms, no layout shift, lazy-load below-the-fold and heavy assets.
- Don't ship obvious performance regressions: no N+1 queries, no fetching entire tables to filter in the client, paginate/limit list queries, memoize expensive renders only when measured.
- Batch and parallelize: independent awaits run concurrently (`Promise.all`), not sequentially.
- Ship small and iterate — a working 80% beats a perfect never, as long as it's correct and not sloppy (see §2).
- Optimize for the shortest path to a verified working state: make the change, run the relevant check, report — don't gold-plate.

## 7. Always verify the result

- Run the relevant test/build/lint/typecheck before claiming done.
- Verify the deliverable in the way the user actually uses it (their command, their flow) — not just "it compiles".
- If a check fails, investigate before claiming success. Report failures honestly, including what wasn't tested and why.
- Keep the best verified working state; don't leave the tree broken.

---

**Priority when rules conflict:** correctness/security (§4) > verify-first (§1) > user-perceived speed & UX (§5, §6) > delivery speed (§6) > elegance (§2, §3).
