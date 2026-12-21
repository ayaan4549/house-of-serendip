import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { getMyEmailStatus, resendVerification } from "@/server/api";

/** Shown to signed-in customers and suppliers whose email address still needs confirming. */
export function VerifyEmailBanner() {
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    getMyEmailStatus()
      .then((s) => setShow(s.required && !s.verified))
      .catch(() => undefined);
  }, []);
  if (!show) return null;
  return (
    <div
      role="status"
      className="my-4 rounded-lg border border-gold-deep/40 bg-secondary/60 p-4 text-sm"
    >
      <p>
        <strong>Please confirm your email address.</strong> We sent you a link when you registered.
        You need to confirm it before placing an order or sending a supplier application.
      </p>
      <Button
        size="sm"
        variant="outline"
        className="mt-2"
        onClick={async () => {
          try {
            setMsg(String(await resendVerification()));
          } catch (e) {
            setMsg(e instanceof Error ? e.message : "Something went wrong.");
          }
        }}
      >
        Send the link again
      </Button>
      {msg && <p className="mt-2">{msg}</p>}
    </div>
  );
}
