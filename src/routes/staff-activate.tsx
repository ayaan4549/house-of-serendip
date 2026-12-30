import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { confirmStaffInvite, startStaffInvite } from "@/server/api";

export const Route = createFileRoute("/staff-activate")({
  validateSearch: (s: Record<string, unknown>) => ({
    token: typeof s["token"] === "string" ? s["token"] : "",
  }),
  head: () => ({
    meta: [
      { title: "Accept invitation | House of Serendip" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Accept,
});

function Accept() {
  const { token } = Route.useSearch();
  const [step, setStep] = useState<{
    email: string;
    role: string;
    secret: string;
    qr: string;
  } | null>(null);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };
  async function choosePassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const password = String(f.get("password") ?? "");
    if (password !== String(f.get("again") ?? ""))
      return setError("The two passwords do not match.");
    await run(async () => setStep(await startStaffInvite({ data: { token, password } })));
  }
  async function confirm(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get("code") ?? "");
    await run(async () => {
      await confirmStaffInvite({ data: { token, code } });
      setDone(true);
    });
  }
  return (
    <main className="mx-auto max-w-md px-5 py-12">
      <h1 className="font-serif text-3xl">Accept your invitation</h1>
      {done ? (
        <p className="mt-4">
          Your account is ready. Sign in with your email, password and authenticator code:{" "}
          <a href="/operations" className="underline">
            Sri Lanka operations
          </a>{" "}
          or{" "}
          <Link to="/admin" className="underline">
            Super Admin
          </Link>
          .
        </p>
      ) : !step ? (
        <form onSubmit={choosePassword} className="mt-4 space-y-3">
          <p className="text-sm text-muted-foreground">
            Choose your own password. Nobody else, including the owner, will know it.
          </p>
          <div>
            <Label htmlFor="p1">Password (at least 12 characters)</Label>
            <Input
              id="p1"
              name="password"
              type="password"
              minLength={12}
              required
              autoComplete="new-password"
            />
          </div>
          <div>
            <Label htmlFor="p2">Type it again</Label>
            <Input
              id="p2"
              name="again"
              type="password"
              minLength={12}
              required
              autoComplete="new-password"
            />
          </div>
          <Button type="submit" className="w-full" disabled={busy}>
            Continue
          </Button>
        </form>
      ) : (
        <form onSubmit={confirm} className="mt-4 space-y-3">
          <p>
            {step.email} · <strong>{step.role}</strong>
          </p>
          <p className="text-sm">
            Scan this with an authenticator app (Google Authenticator, Microsoft Authenticator or
            similar), then enter the 6-digit code.
          </p>
          <div className="w-[220px]" dangerouslySetInnerHTML={{ __html: step.qr }} />
          <p className="break-all text-xs text-muted-foreground">
            Can't scan? Enter this key: {step.secret}
          </p>
          <div>
            <Label htmlFor="c">6-digit code</Label>
            <Input
              id="c"
              name="code"
              inputMode="numeric"
              pattern="\d{6}"
              required
              autoComplete="one-time-code"
            />
          </div>
          <Button type="submit" className="w-full" disabled={busy}>
            Finish
          </Button>
        </form>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}
    </main>
  );
}
