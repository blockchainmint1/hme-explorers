import { createFileRoute } from "@tanstack/react-router";
import { isUtxoChainId } from "@/lib/chains";

// Same-origin proxy for a chain's mempool indexer: /txc/api/v1/* and
// /isk/api/v1/*. Read-only, except transaction broadcast.
const MAX_TX_BYTES = 100_000;

export const Route = createFileRoute("/$chain/api/v1/$")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const api = await import("@/lib/utxo/legacy-api.server");
        if (!isUtxoChainId(params.chain)) return api.notFound();
        const splat = params._splat ?? "";
        if (api.badProxyPath(splat)) return new Response("Bad path", { status: 400 });
        const search = new URL(request.url).search;
        return api.proxyIndexer(params.chain, `/api/v1/${splat}${search}`, "GET", null);
      },
      POST: async ({ request, params }) => {
        const api = await import("@/lib/utxo/legacy-api.server");
        if (!isUtxoChainId(params.chain)) return api.notFound();
        // Only transaction broadcast is allowed, with a size cap.
        if ((params._splat ?? "") !== "tx") {
          return new Response("Method not allowed", { status: 405 });
        }
        const declared = Number(request.headers.get("content-length") ?? "0");
        if (declared > MAX_TX_BYTES) return new Response("Bad transaction", { status: 400 });
        const body = await request.arrayBuffer();
        if (body.byteLength === 0 || body.byteLength > MAX_TX_BYTES) {
          return new Response("Bad transaction", { status: 400 });
        }
        return api.proxyIndexer(params.chain, "/api/v1/tx", "POST", body);
      },
      OPTIONS: async () =>
        new Response(null, {
          status: 204,
          headers: {
            "access-control-allow-origin": "*",
            "access-control-allow-methods": "GET, POST, OPTIONS",
            "access-control-allow-headers": "Content-Type, Authorization",
            "access-control-max-age": "86400",
          },
        }),
    },
  },
});
