const CONTACT_EMAIL = 'dumpapp.contact@gmail.com'; // ← replace with your real address before publishing

/**
 * Shared shell for the legal pages. No session needed — these are
 * public, plain, and honest.
 */
function LegalShell({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <div className="safe-top safe-bottom min-h-dvh bg-ink px-6">
      <header className="flex h-14 items-center">
        <span className="text-lg font-black tracking-tighter">
          dump<span className="text-magenta">.</span>
        </span>
      </header>
      <main className="mx-auto max-w-md pb-16">
        <h1 className="text-3xl font-black tracking-tight">{title}</h1>
        <p className="mb-8 mt-1 text-xs text-muted">Last updated: {updated}</p>
        <div className="space-y-6 text-sm leading-relaxed text-paper/80 [&_h2]:text-base [&_h2]:font-black [&_h2]:text-paper [&_li]:ml-4 [&_li]:list-disc [&_a]:text-magenta [&_a]:underline">
          {children}
        </div>
        <p className="mt-12 text-xs text-muted">
          Questions? Email{' '}
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-magenta">
            {CONTACT_EMAIL}
          </a>
        </p>
      </main>
    </div>
  );
}

export function PrivacyPolicy() {
  return (
    <LegalShell title="Privacy Policy" updated="February 2026">
      <section className="space-y-3">
        <p>
          dump is a photo-sharing app for friend groups. This policy explains
          exactly what we collect and why — in plain language.
        </p>

        <h2>What we collect</h2>
        <ul className="space-y-2">
          <li>
            <strong>Account:</strong> when you sign in with Google, we receive
            your name, email address, and profile photo. We use this to show
            who uploaded what.
          </li>
          <li>
            <strong>Guests:</strong> if you open an invite link without
            signing in, we create an anonymous session (a random ID) so you
            can view and upload. It contains no personal data.
          </li>
          <li>
            <strong>Photos and videos:</strong> the media you upload, stored
            at full resolution.
          </li>
          <li>
            <strong>Activity:</strong> reactions, comments, group memberships,
            and timestamps.
          </li>
        </ul>

        <h2>Who can see your photos</h2>
        <p>
          Only members of the group you uploaded to — that is, people who
          opened the group&apos;s invite link (and typed its PIN, if the host
          set one). Photos are not public, not indexed by search engines, and
          not visible to other groups.
        </p>
        <p className="text-muted">
          Anyone with the link can join unless the host turns guests off, so
          treat group links like a key: only share them with people you want
          in.
        </p>

        <h2>Where your data lives</h2>
        <p>
          Media and account data are stored on Supabase (hosted on AWS).
          Thumbnails are resized on the fly by ImageKit. Both are established
          infrastructure providers; we do not sell or share your data with
          advertisers, ever.
        </p>

        <h2>What we don&apos;t do</h2>
        <ul className="space-y-2">
          <li>No ads. No trackers. No analytics profiles.</li>
          <li>No selling data. No third-party marketing, period.</li>
          <li>No reading your photo library — uploads only happen when you pick files.</li>
        </ul>

        <h2>Deleting your data</h2>
        <ul className="space-y-2">
          <li>Delete any photo or video you uploaded, anytime, from the viewer.</li>
          <li>Delete a whole group (as host) from its settings — photos go with it.</li>
          <li>
            To delete your account entirely, email us and we will remove your
            account, profile, and uploads.
          </li>
        </ul>

        <h2>Changes</h2>
        <p>
          If this policy changes meaningfully, we&apos;ll update the date
          above and, for big changes, show a notice in the app.
        </p>
      </section>
    </LegalShell>
  );
}

export function Terms() {
  return (
    <LegalShell title="Terms of Service" updated="February 2026">
      <section className="space-y-3">
        <p>
          By using dump, you agree to these terms. Short version: be decent,
          own what you share, and don&apos;t break the law.
        </p>

        <h2>1. Your account</h2>
        <p>
          You are responsible for the activity under your account (or your
          anonymous guest session). You must be old enough to use the internet
          services legally in your country.
        </p>

        <h2>2. Your photos</h2>
        <p>
          You keep all rights to the photos and videos you upload. You give us
          only the license needed to run the service: storing, displaying to
          your group&apos;s members, resizing for thumbnails, and rendering
          collages.
        </p>
        <p>
          Only upload content you have the right to share, and get consent
          before posting identifiable photos of other people. If someone asks
          you to remove a photo of them, do it.
        </p>

        <h2>3. What you must not do</h2>
        <ul className="space-y-2">
          <li>Illegal content of any kind — this includes, without exception, sexual content involving minors. We report it.</li>
          <li>Harassment, hate, or threats through photos or comments.</li>
          <li>Impersonating others, or uploading content to groups you were not invited to.</li>
          <li>Attacking, scraping, or overloading the service.</li>
        </ul>

        <h2>4. Groups</h2>
        <p>
          Group hosts control their group: the invite link, the PIN, and
          whether guests can join. Hosts can delete a group and everything in
          it — that is the point of the app, so back up anything you care
          about.
        </p>

        <h2>5. Availability</h2>
        <p>
          dump is provided &ldquo;as is&rdquo; while it is new. We work hard
          to keep it fast and online, but we do not promise it will never go
          down or lose data. Do not use it as the only copy of anything
          irreplaceable.
        </p>

        <h2>6. Ending things</h2>
        <p>
          You can stop using dump anytime. We can suspend accounts or content
          that break these terms — or the law.
        </p>

        <h2>7. Liability</h2>
        <p>
          To the fullest extent the law allows, dump and its operator are not
          liable for indirect or consequential damages arising from your use
          of the service.
        </p>

        <h2>8. Changes</h2>
        <p>
          We may update these terms as the app grows. Continued use after a
          change means you accept it. Material changes get a notice in the
          app.
        </p>
      </section>
    </LegalShell>
  );
}
