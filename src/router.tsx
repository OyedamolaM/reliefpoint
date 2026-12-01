import { QueryClient } from "@tanstack/react-query";
import { createRouter, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { QueryCache } from "@tanstack/react-query";
import { notifyError } from "./lib/api";

function RouteErrorComponent({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <section className="mx-auto my-12 w-full max-w-xl rounded-xl border border-border bg-background p-6 text-center">
      <h1 className="text-lg font-semibold text-foreground">This section couldn’t load</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        You can try again while the rest of the page stays available.
      </p>
      <button
        className="mt-5 inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground"
        onClick={() => {
          router.invalidate();
          reset();
        }}
      >
        Try again
      </button>
    </section>
  );
}

export const getRouter = () => {
  // One client per request: a module-level QueryClient leaks cached data between SSR requests.
  const queryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: (error) => {
        if (typeof window !== "undefined") notifyError(error);
      },
    }),
    defaultOptions: { queries: { staleTime: 300000, refetchOnWindowFocus: false, retry: 1 } },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    defaultErrorComponent: RouteErrorComponent,
    scrollRestoration: true,
    // Lets Query own freshness; set caching defaults on the QueryClient, not the router.
    defaultPreloadStaleTime: 0,
  });

  return router;
};
