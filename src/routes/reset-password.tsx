import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { PageHero } from "@/components/site/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { completePasswordReset, requestPasswordReset } from "@/server/api";

export const Route = createFileRoute("/reset-password")({
  validateSearch: (s: Record<string, unknown>) => ({
    token: typeof s["token"] === "string" ? s["token"] : "",
  }),
  head: () => ({
    meta: [
      { title: "Reset your password | House of Serendip" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Reset,
});

function Reset() {
  const { token } = Route.useSearch();
  const [msg, setMsg] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  async function request(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const email = String(new FormData(e.currentTarget).get("email") ?? "");
    try {
      await requestPasswordReset({ data: { email } });
      setDone(true);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }
  async function complete(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const password = String(f.get("password") ?? "");
    if (password !== String(f.get("confirm") ?? "")) {
      setMsg("The two passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      await completePasswordReset({ data: { token, password } });
      setDone(true);
      setMsg(null);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main>
      <PageHero eyebrow="Your account" title="Reset your password" />
      <div className="mx-auto max-w-md px-5 py-12">
        {!token ? (
          done ? (
            <p>
              If an account exists for that address, we have emailed a link to reset the password.
              The link works for one hour.
            </p>
          ) : (
            <form onSubmit={request} className="space-y-3">
              <div>
                <Label htmlFor="re">Email address</Label>
                <Input id="re" name="email" type="email" autoComplete="username" required />
              </div>
              <Button type="submit" className="w-full" disabled={busy}>
                Email me a reset link
              </Button>
            </form>
          )
        ) : done ? (
          <p>
            Your password has been changed and you have been signed out everywhere.{" "}
            <Link to="/account" className="underline underline-offset-4">
              Sign in
            </Link>
            . Staff sign in at Super Admin with their authenticator code as usual.
          </p>
        ) : (
          <form onSubmit={complete} className="space-y-3">
            <div>
              <Label htmlFor="np">New password (at least 12 characters)</Label>
              <Input
                id="np"
                name="password"
                type="password"
                minLength={12}
                autoComplete="new-password"
                required
              />
            </div>
            <div>
              <Label htmlFor="nc">Type it again</Label>
              <Input
                id="nc"
                name="confirm"
                type="password"
                minLength={12}
                autoComplete="new-password"
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={busy}>
              Change password
            </Button>
          </form>
        )}
        {msg && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {msg}
          </p>
        )}
      </div>
    </main>
  );
}
