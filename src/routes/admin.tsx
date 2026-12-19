import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/admin")({
  component: () => (
    <main className="mx-auto max-w-3xl px-5 py-20">
      <h1 className="text-4xl">Administration</h1>
      <p className="mt-5">
        Administration is not available. Secure authentication and role enforcement must be
        implemented before access can be granted.
      </p>
    </main>
  ),
});
