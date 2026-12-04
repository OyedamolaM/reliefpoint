import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { CommerceProvider } from "@/components/commerce-provider";
import { AuthProvider } from "@/components/auth-provider";
import { Toaster } from "@/components/ui/sonner";
import { loadStorefront } from "@/lib/public-data";
import { toast } from "sonner";
import { GlobalNotifications } from "@/components/global-notifications";
import { canonicalUrl } from "@/lib/seo";
import { CookieNotice } from "@/components/cookie-notice";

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
  const router = useRouter();
  useEffect(() => {
    toast.error("This page couldn’t load. Please try again.", { id: "page-error" });
  }, [error]);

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
  loader: () => loadStorefront(),
  head: ({ matches }) => ({
    // Each content route defines its own social preview through pageMeta.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "ReliefPoint Pharmacy | Everyday care, delivered" },
      {
        name: "description",
        content:
          "Explore everyday wellness, trusted pharmacy essentials and a little more care, from ReliefPoint Pharmacy.",
      },
      { name: "author", content: "ReliefPoint Pharmacy" },
      { name: "application-name", content: "ReliefPoint Pharmacy" },
      { name: "theme-color", content: "#173FC5" },
      { property: "og:title", content: "ReliefPoint Pharmacy | Everyday care, delivered" },
      {
        property: "og:description",
        content:
          "Explore everyday wellness, trusted pharmacy essentials and a little more care, from ReliefPoint Pharmacy.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "canonical", href: canonicalUrl(matches.at(-1)?.pathname ?? "/") },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;450;500;550;600;650;700&family=DM+Serif+Display&display=swap",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/reliefpoint-favicon.png?v=1", type: "image/png", sizes: "180x180" },
      { rel: "apple-touch-icon", href: "/reliefpoint-favicon.png?v=1" },
    ],
  }),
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
        <Toaster position="top-right" richColors closeButton />
        <GlobalNotifications />
        <CookieNotice />
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const data = Route.useLoaderData();

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider enabled={data.configured}>
        <CommerceProvider
          initialCatalog={data.products}
          backendEnabled={data.configured}
          catalogUnavailable={data.catalogUnavailable}
          businessSettings={data.settings}
          categoryNames={data.categories}
          categoryIcons={data.categoryIcons}
          categoryImages={data.categoryImages}
          categorySubcategories={data.subcategories}
          navigationCategories={data.navigationCategories}
        >
          <Outlet />
        </CommerceProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
