import { createFileRoute } from "@tanstack/react-router";
import {
  apiErrorResponse,
  jsonResponse,
  textResponse,
  upstreamData,
  readOptions,
} from "@/lib/zcu/http";
import { ZCU_BLOCK_ID, ZCU_HASH } from "@/lib/zcu/config";
import type { ZcuBlock } from "@/lib/zcu/api";

async function latestBlock() {
  const blocks = await upstreamData<ZcuBlock[]>("blocks");
  const latest = blocks[0];
  if (!latest) throw new Error("Empty block feed");
  return latest;
}
export const Route = createFileRoute("/zcu/api/$fn")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const query = new URL(request.url).searchParams;
        try {
          switch (params.fn) {
            case "getblockcount":
              return textResponse(String((await latestBlock()).number));
            case "getdifficulty":
              return textResponse(String((await latestBlock()).difficulty));
            case "getblockhash": {
              const index = query.get("index") ?? "";
              if (!/^(?:0|[1-9][0-9]{0,15})$/.test(index) || !Number.isSafeInteger(Number(index)))
                return textResponse("Valid index required", 400);
              return textResponse((await upstreamData<ZcuBlock>(`block/${index}`)).hash);
            }
            case "getblock": {
              const id = query.get("hash") ?? "";
              if (!ZCU_BLOCK_ID.test(id))
                return jsonResponse({ error: "Valid block hash or number required" }, 400);
              return jsonResponse(await upstreamData(`block/${id}`));
            }
            case "getrawtransaction": {
              const hash = query.get("txid") ?? "";
              if (!ZCU_HASH.test(hash))
                return jsonResponse({ error: "Valid transaction hash required" }, 400);
              return jsonResponse(await upstreamData(`tx/${hash}`));
            }
            case "getconnectioncount":
            case "getnetworkhashps":
            case "getmoneysupply":
            case "getmaxmoney":
            case "getmasternodecount":
            case "getvotelist":
              return jsonResponse(
                {
                  error: "No truthful ZCU equivalent is exposed by the public backend",
                  legacyMethod: params.fn,
                },
                501,
              );
            default:
              return jsonResponse({ error: "Unknown API method", method: params.fn }, 404);
          }
        } catch (error) {
          return apiErrorResponse(error);
        }
      },
      OPTIONS: readOptions,
    },
  },
});
