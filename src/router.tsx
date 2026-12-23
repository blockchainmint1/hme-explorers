import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query";
import { FeedError, ResourceNotFound } from "./components/RouteFeedback";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: 15_000, retry: 1 } },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
    defaultErrorComponent: FeedError,
    defaultNotFoundComponent: ResourceNotFound,
  });

  // Ship server-fetched query data to the browser so pages don't refetch on load.
  setupRouterSsrQueryIntegration({ router, queryClient });

  return router;
};
