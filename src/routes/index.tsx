import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/")({ component: Index });

// A local staging placeholder, replacing the provider-hosted starter graphic.
// The complete homepage is a separate, later development stage.
function Index() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-5 py-12">
      <div className="max-w-lg text-center">
        <p className="eyebrow text-gold-deep">Development preview</p>
        <h1 className="mt-4 text-4xl text-primary md:text-5xl">House of Serendip</h1>
        <p className="mt-4 text-muted-foreground">The showcase is in development. No orders or payments are accepted.</p>
        <Link to="/shop/$slug" params={{ slug: "batik-elephant-parade-wall-hanging" }} className="mt-6 inline-block text-primary underline underline-offset-4">
          View a recovered showcase example
        </Link>
      </div>
    </main>
  );
}
