import { createFileRoute } from "@tanstack/react-router";
import {
  apiErrorResponse,
  jsonResponse,
  textResponse,
  upstreamData,
  readOptions,
} from "@/lib/zcu/http";
import { ZCU_ADDRESS, ZCU_HASH } from "@/lib/zcu/config";
import { exactZcuAmount, type ZcuAddress, type ZcuBlock } from "@/lib/zcu/api";

export const Route = createFileRoute("/zcu/ext/$")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const parts = (params._splat ?? "").split("/");
        const [method = "", arg] = parts;
        if (parts.length > 2) return jsonResponse({ error: "Invalid endpoint path" }, 400);
        try {
          switch (method) {
            case "getaddress":
            case "getbalance": {
              if (!ZCU_ADDRESS.test(arg ?? ""))
                return jsonResponse({ error: "Valid address required" }, 400);
              const query = new URL(request.url).searchParams;
              const page = query.get("page");
              if (page != null && !/^[1-9][0-9]{0,5}$/.test(page))
                return jsonResponse({ error: "Valid page required" }, 400);
              const account = await upstreamData<ZcuAddress>(
                `address/${arg}${page ? `?page=${page}` : ""}`,
              );
              return method === "getbalance"
                ? textResponse(exactZcuAmount(account.balance))
                : jsonResponse(account);
            }
            case "gettx": {
              if (!ZCU_HASH.test(arg ?? ""))
                return jsonResponse({ error: "Valid transaction hash required" }, 400);
              return jsonResponse(await upstreamData(`tx/${arg}`));
            }
            case "getlasttxs":
            case "getaddresstxs":
              return jsonResponse(
                {
                  error:
                    "Legacy history format is not supported; use /api/v1/address/{address}?page=N for indexed account history",
                  method,
                },
                501,
              );
            case "getcurrentprice":
              return jsonResponse({ error: "DEX market adapter not configured" }, 503);
            case "getnetworkpeers":
            case "getmoneysupply":
            case "getdistribution":
              return jsonResponse(
                { error: "No truthful ZCU equivalent is exposed by the public backend", method },
                501,
              );
            case "getbasicstats":
            case "getsummary": {
              const blocks = await upstreamData<ZcuBlock[]>("blocks");
              const latest = blocks[0];
              if (!latest) throw new Error("Empty block feed");
              return jsonResponse({
                blockcount: latest.number,
                difficulty: latest.difficulty,
                gasUsed: latest.gasUsed,
                gasLimit: latest.gasLimit,
                recentTxCount: blocks.reduce((sum, block) => sum + block.txCount, 0),
                chain: "ZCU",
              });
            }
            default:
              return jsonResponse({ error: "Unknown legacy endpoint", method }, 404);
          }
        } catch (error) {
          return apiErrorResponse(error);
        }
      },
      OPTIONS: readOptions,
    },
  },
});
