import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { PageHero } from "@/components/site/bits";
import { confirmMyEmail } from "@/server/api";

export const Route = createFileRoute("/verify")({
  validateSearch: (s: Record<string, unknown>) => ({
    token: typeof s["token"] === "string" ? s["token"] : "",
  }),
  head: () => ({
    meta: [
      { title: "Confirm your email | House of Serendip" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Verify,
});

function Verify() {
  const { token } = Route.useSearch();
  const [state, setState] = useState<"working" | "done" | string>("working");
  useEffect(() => {
    if (!token) {
      setState("This confirmation link is not valid.");
      return;
    }
    confirmMyEmail({ data: { token } })
      .then(() => setState("done"))
      .catch((e: unknown) => setState(e instanceof Error ? e.message : "Something went wrong."));
  }, [token]);
  return (
    <main>
      <PageHero eyebrow="Your account" title="Confirm your email" />
      <div className="mx-auto max-w-xl px-5 py-12">
        {state === "working" ? (
          <p>Confirming…</p>
        ) : state === "done" ? (
          <p>
            Thank you, your email address is confirmed.{" "}
            <Link to="/account" className="underline underline-offset-4">
              Go to your account
            </Link>
            .
          </p>
        ) : (
          <p role="alert">{state}</p>
        )}
      </div>
    </main>
  );
}
