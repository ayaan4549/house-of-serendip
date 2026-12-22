import { useState, type FormEvent } from "react";
import { useRouter } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signIn, signOut } from "@/server/api";
import { workspaceFor } from "@/lib/permissions";

const message = (e: unknown) =>
  e instanceof Error ? e.message : "Something went wrong. Please try again.";

export function SignInForm({ title = "Staff sign-in" }: { title?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const user = await signIn({
        data: {
          email: String(f.get("email") ?? ""),
          password: String(f.get("password") ?? ""),
          code: String(f.get("code") ?? ""),
        },
      });
      // Send each person to their own workspace (Super Admin, Sri Lanka Operations, artisan or customer).
      const home = user ? workspaceFor(user) : null;
      if (home && home !== window.location.pathname) {
        window.location.assign(home);
        return;
      }
      await router.invalidate();
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="mx-auto max-w-md px-4 py-16">
      <a href="/" className="mb-8 flex items-center gap-2">
        <img
          src="/logo-mark-96.png"
          alt=""
          width={40}
          height={40}
          className="h-10 w-10 rounded-sm"
        />
        <span className="font-serif text-lg">House of Serendip</span>
      </a>
      <h1 className="font-serif text-3xl">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Sign in with your House of Serendip account. Staff also enter the 6-digit code from their
        authenticator app.
      </p>
      <form onSubmit={submit} className="mt-8 space-y-4">
        <div>
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" autoComplete="username" required />
        </div>
        <div>
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </div>
        <div>
          <Label htmlFor="code">Authenticator code</Label>
          <Input
            id="code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            placeholder="123456"
          />
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" disabled={busy} className="w-full">
          {busy ? "Signing in…" : "Sign in"}
        </Button>
        <a
          href="/reset-password"
          className="block text-center text-sm underline underline-offset-4"
        >
          Forgot your password?
        </a>
      </form>
    </section>
  );
}

export function SignOutButton() {
  const router = useRouter();
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={async () => {
        await signOut();
        await router.invalidate();
      }}
    >
      Sign out
    </Button>
  );
}
