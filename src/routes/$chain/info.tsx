import { createFileRoute, redirect } from "@tanstack/react-router";

// The legacy Iquidus explorers served API docs at /info.
export const Route = createFileRoute("/$chain/info")({
  beforeLoad: ({ params }) => {
    throw redirect({ to: "/$chain/api", params: { chain: params.chain } });
  },
  component: () => null,
});
