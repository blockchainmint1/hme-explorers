import { createFileRoute, redirect } from "@tanstack/react-router";

// A record link without a chain: let search find which chain it is on.
export const Route = createFileRoute("/address/$id")({
  beforeLoad: ({ params }) => {
    throw redirect({
      to: "/search",
      search: { q: /^\d{1,9}$/.test(params.id) ? Number(params.id) : params.id },
      replace: true,
    });
  },
  component: () => null,
});
