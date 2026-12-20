import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { confirmOwner, createOwner, getSetupStatus, runSetupMigrations } from "@/server/api";

export const Route = createFileRoute("/setup")({
  head: () => ({
    meta: [
      { title: "Setup | House of Serendip" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  loader: () => getSetupStatus(),
  staleTime: 0,
  component: Setup,
});

const msg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
const Check = ({ ok, children }: { ok: boolean; children: string }) => (
  <li>
    {ok ? "✅" : "❌"} {children}
  </li>
);

function Setup() {
  const s = Route.useLoaderData();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [qr, setQr] = useState<{ svg: string; secret: string } | null>(null);
  const [done, setDone] = useState(false);
  const field = (f: FormData, k: string) => String(f.get(k) ?? "");

  async function migrate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await runSetupMigrations({ data: { code: field(new FormData(e.currentTarget), "code") } });
      await router.invalidate();
    } catch (err) {
      setError(msg(err));
    } finally {
      setBusy(false);
    }
  }
  async function owner(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      if (!qr) {
        const r = await createOwner({
          data: {
            code: field(f, "code"),
            email: field(f, "email"),
            password: field(f, "password"),
          },
        });
        setQr({ svg: r.qr, secret: r.secret });
      } else {
        await confirmOwner({
          data: {
            code: field(f, "code"),
            email: field(f, "email"),
            password: field(f, "password"),
            totp: field(f, "totp"),
          },
        });
        setDone(true);
      }
    } catch (err) {
      setError(msg(err));
    } finally {
      setBusy(false);
    }
  }

  const configOk = s.database && s.appSecret && s.setupCode;
  return (
    <section className="mx-auto max-w-xl px-4 py-12">
      <h1 className="font-serif text-3xl">House of Serendip setup</h1>
      <ul className="mt-6 space-y-1 text-sm">
        <Check ok={s.database}>Database details are set in Hostinger</Check>
        <Check ok={s.reachable}>The database answers</Check>
        <Check ok={s.appSecret}>App secret is set</Check>
        <Check ok={s.setupCode}>Setup code is set</Check>
        <Check ok={s.reachable && s.pending.length === 0}>Database tables are installed</Check>
        <Check ok={s.hasAccounts || done}>Owner account exists</Check>
      </ul>
      {error && (
        <p role="alert" className="mt-6 text-sm text-destructive">
          {error}
        </p>
      )}
      {s.foreignTables > 0 && (
        <p className="mt-6 text-sm text-destructive">
          This database already contains other tables, so setup will not touch it. Use a new, empty
          database for House of Serendip.
        </p>
      )}

      {configOk && s.reachable && s.pending.length > 0 && s.foreignTables === 0 && (
        <form onSubmit={migrate} className="mt-8 space-y-4">
          <h2 className="text-xl">Step 1 · Install database tables</h2>
          <div>
            <Label htmlFor="code">Setup code</Label>
            <Input id="code" name="code" type="password" required />
          </div>
          <Button type="submit" disabled={busy}>
            {busy ? "Installing…" : `Install ${s.pending.length} migration(s)`}
          </Button>
        </form>
      )}

      {configOk && s.reachable && s.pending.length === 0 && !s.hasAccounts && !done && (
        <form onSubmit={owner} className="mt-8 space-y-4">
          <h2 className="text-xl">Step 2 · Create the owner account</h2>
          <div>
            <Label htmlFor="code2">Setup code</Label>
            <Input id="code2" name="code" type="password" required />
          </div>
          <div>
            <Label htmlFor="email">Your email</Label>
            <Input id="email" name="email" type="email" required />
          </div>
          <div>
            <Label htmlFor="password">New password (at least 12 characters)</Label>
            <Input
              id="password"
              name="password"
              type="password"
              minLength={12}
              autoComplete="new-password"
              required
            />
          </div>
          {qr && (
            <div className="rounded-lg border p-4">
              <p className="text-sm">
                Scan this with an authenticator app (Google Authenticator, Microsoft Authenticator
                or similar), then type the 6-digit code it shows.
              </p>
              <div className="mt-3 w-[220px]" dangerouslySetInnerHTML={{ __html: qr.svg }} />
              <p className="mt-2 break-all text-xs text-muted-foreground">
                Can't scan? Enter this key manually: {qr.secret}
              </p>
              <div className="mt-3">
                <Label htmlFor="totp">6-digit code</Label>
                <Input id="totp" name="totp" inputMode="numeric" maxLength={6} required />
              </div>
            </div>
          )}
          <Button type="submit" disabled={busy}>
            {busy ? "Working…" : qr ? "Confirm and finish" : "Create owner"}
          </Button>
        </form>
      )}

      {(done || s.hasAccounts) && s.pending.length === 0 && (
        <p className="mt-8">
          Setup is complete.{" "}
          <a className="underline" href="/admin">
            Go to the Super Admin sign-in
          </a>
          .
        </p>
      )}
    </section>
  );
}
