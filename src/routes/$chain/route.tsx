import { createFileRoute, notFound, Outlet } from "@tanstack/react-router";
import { isUtxoChainId } from "@/lib/chains";

// Layout for the Bitcoin-style chains. /txc/* and /isk/* share every page
// below; anything else in the first path segment is a 404. (/zcu/* has its
// own static routes, which take precedence over this dynamic segment.)
export const Route = createFileRoute("/$chain")({
  beforeLoad: ({ params }) => {
    if (!isUtxoChainId(params.chain)) throw notFound();
  },
  component: Outlet,
});
