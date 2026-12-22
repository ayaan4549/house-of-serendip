import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PwaSupport } from "@/components/PwaSupport";
import {
  useRouterState,
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import type { ReactNode } from "react";

import { RetailProvider } from "@/modules/commerce/RetailProvider";
import { SiteShell } from "@/components/site/site-shell";
import { SiteCopyProvider } from "@/modules/content/site-copy-context";
import { getPublicCatalogue, getSiteCopy } from "@/server/api";
import { CatalogueProvider } from "@/modules/catalogue/catalogue-context";
import { publicPath, SITE_ORIGIN, SITE_DESCRIPTION, organizationSchema } from "../lib/discovery";
import appCss from "../styles.css?url";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: ({ matches, loaderData }) => {
    const pathname = matches.at(-1)?.pathname ?? "";
    const copy = loaderData?.copy;
    const siteTitle = copy?.seoSiteTitle || "House of Serendip";
    const siteDescription = copy?.seoSiteDescription || SITE_DESCRIPTION;
    const shareImage = SITE_ORIGIN + (copy?.seoShareImage || "/og-image.jpg");
    const isPublic = publicPath(pathname);
    return {
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { title: siteTitle },
        { name: "description", content: siteDescription },
        { name: "author", content: "House of Serendip" },
        { property: "og:title", content: siteTitle },
        { property: "og:description", content: siteDescription },
        { property: "og:image", content: shareImage },
        { name: "twitter:image", content: shareImage },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
        // Installable app (PWA): brand colour and home-screen behaviour on iPhone and iPad.
        { name: "theme-color", content: "#0b3f3c" },
        { name: "mobile-web-app-capable", content: "yes" },
        { name: "apple-mobile-web-app-capable", content: "yes" },
        { name: "apple-mobile-web-app-status-bar-style", content: "default" },
        { name: "apple-mobile-web-app-title", content: "Serendip" },
        { name: "application-name", content: "House of Serendip" },
        ...(!isPublic ? [{ name: "robots", content: "noindex, nofollow" }] : []),
      ],
      scripts:
        pathname === "/"
          ? [{ type: "application/ld+json", children: JSON.stringify(organizationSchema) }]
          : [],
      links: [
        ...(isPublic ? [{ rel: "canonical", href: SITE_ORIGIN + pathname }] : []),
        {
          rel: "stylesheet",
          href: appCss,
        },
        { rel: "icon", href: "/favicon.ico", sizes: "any" },
        { rel: "apple-touch-icon", href: "/pwa/apple-touch-icon-180.png", sizes: "180x180" },
        { rel: "manifest", href: "/manifest.webmanifest" },
      ],
    };
  },
  loader: async () => {
    const [copy, catalogue] = await Promise.all([getSiteCopy(), getPublicCatalogue()]);
    return { copy, catalogue };
  },
  staleTime: 15_000,
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

/** Authenticated workspaces and print views use their own frame, without the storefront header, basket or footer. */
const WORKSPACE_PATHS =
  /^\/(admin|operations|operations-grn|operations-statement|artisan|artisan-statement|staff-activate)\/?$/;

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const workspace = WORKSPACE_PATHS.test(pathname);

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <SiteCopyProvider copy={Route.useLoaderData()?.copy}>
        <CatalogueProvider catalogue={Route.useLoaderData()?.catalogue}>
          <RetailProvider>
            <PwaSupport />
            {workspace ? (
              <Outlet />
            ) : (
              <SiteShell>
                <Outlet />
              </SiteShell>
            )}
          </RetailProvider>
        </CatalogueProvider>
      </SiteCopyProvider>
    </QueryClientProvider>
  );
}
