import { createFileRoute } from "@tanstack/react-router";
import { isUtxoChainId } from "@/lib/chains";

// Legacy Iquidus /api/<fn> surface, per chain: /txc/api/getblockcount etc.
export const Route = createFileRoute("/$chain/api/$fn")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const api = await import("@/lib/utxo/legacy-api.server");
        if (!isUtxoChainId(params.chain)) return api.notFound();
        try {
          return await api.handleApiFn(params.chain, params.fn, new URL(request.url));
        } catch (e) {
          console.error("legacy api error", params.chain, params.fn, e);
          return api.text("upstream unavailable", 502);
        }
      },
      OPTIONS: async () => (await import("@/lib/utxo/legacy-api.server")).preflight(),
    },
  },
});
