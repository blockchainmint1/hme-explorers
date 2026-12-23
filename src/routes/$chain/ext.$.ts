import { createFileRoute } from "@tanstack/react-router";
import { isUtxoChainId } from "@/lib/chains";

// Legacy Iquidus /ext/* surface, per chain: /txc/ext/getsummary etc.
export const Route = createFileRoute("/$chain/ext/$")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const api = await import("@/lib/utxo/legacy-api.server");
        if (!isUtxoChainId(params.chain)) return api.notFound();
        try {
          return await api.handleExt(params.chain, params._splat ?? "");
        } catch (e) {
          console.error("ext api error", params.chain, e);
          return api.text("upstream unavailable", 502);
        }
      },
      OPTIONS: async () => (await import("@/lib/utxo/legacy-api.server")).preflight(),
    },
  },
});
