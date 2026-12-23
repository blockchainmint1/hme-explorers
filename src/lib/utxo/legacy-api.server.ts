import { UTXO_CHAINS, type UtxoChainId } from "../chains";

// The legacy Iquidus API surface (/api/<fn> and /ext/*) that the old
// per-chain explorers served. It is answered here per chain so anything
// still pointing at a legacy host keeps working. Values come from the
// chain's node RPC when it is configured and fall back to the mempool
// indexer wherever the indexer can answer the same question.

const SAFE_ID = /^[A-Za-z0-9]{20,100}$/;
const HEX64 = /^[0-9a-fA-F]{64}$/;

export const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, OPTIONS",
  "access-control-allow-headers": "Content-Type, Authorization",
} as const;

export function text(body: string, status = 200) {
  return new Response(body, {
    status,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": status === 200 ? "public, max-age=5" : "no-store",
      ...CORS,
    },
  });
}

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": status === 200 ? "public, max-age=5" : "no-store",
      ...CORS,
    },
  });
}

export const notFound = () => new Response("Not found", { status: 404, headers: CORS });

export const preflight = () =>
  new Response(null, { status: 204, headers: { ...CORS, "access-control-max-age": "86400" } });

function indexer(chain: UtxoChainId, path: string): Promise<Response> {
  return fetch(`${UTXO_CHAINS[chain].upstream}${path}`, {
    headers: { accept: "application/json,text/plain,*/*" },
    redirect: "manual",
    signal: AbortSignal.timeout(10_000),
  });
}

async function indexerText(chain: UtxoChainId, path: string): Promise<string> {
  const r = await indexer(chain, path);
  if (!r.ok) throw new Error(`${r.status} ${path}`);
  return (await r.text()).trim();
}

/** Pass an indexer response through with our CORS headers. */
async function passthrough(chain: UtxoChainId, path: string): Promise<Response> {
  const upstream = await indexer(chain, path);
  // Never relay a redirect: a 3xx from the indexer means "not available".
  if (upstream.status >= 300 && upstream.status < 400) return text("upstream unavailable", 502);
  const headers = new Headers(CORS);
  const ct = upstream.headers.get("content-type");
  if (ct) headers.set("content-type", ct);
  headers.set("cache-control", upstream.ok ? "public, max-age=5" : "no-store");
  return new Response(upstream.body, { status: upstream.status, headers });
}

/** Node first when configured, indexer otherwise (or when the node fails). */
async function nodeOr<T>(
  chain: UtxoChainId,
  viaNode: (r: ReturnType<typeof import("./rpc.server").rpcFor>) => Promise<T>,
  viaIndexer: () => Promise<T>,
): Promise<T> {
  const { rpcConfigured, rpcFor } = await import("./rpc.server");
  if (rpcConfigured(chain)) {
    try {
      return await viaNode(rpcFor(chain));
    } catch (e) {
      console.error(`${chain} rpc failed, using indexer`, e);
    }
  }
  return viaIndexer();
}

async function tipDifficulty(chain: UtxoChainId): Promise<number> {
  const r = await indexer(chain, "/api/v1/blocks");
  if (!r.ok) throw new Error(`${r.status} blocks`);
  const blocks = (await r.json()) as { difficulty: number }[];
  if (!blocks.length) throw new Error("no blocks");
  return blocks[0].difficulty;
}

/** GET /<chain>/api/<fn> */
export async function handleApiFn(chain: UtxoChainId, fn: string, url: URL): Promise<Response> {
  const c = UTXO_CHAINS[chain];
  const { rpcConfigured, rpcFor } = await import("./rpc.server");
  switch (fn) {
    case "getdifficulty":
      return text(
        String(
          await nodeOr(
            chain,
            (r) => r.getdifficulty(),
            () => tipDifficulty(chain),
          ),
        ),
      );
    case "getblockcount":
      return text(
        String(
          await nodeOr(
            chain,
            (r) => r.getblockcount(),
            async () => Number(await indexerText(chain, "/api/v1/blocks/tip/height")),
          ),
        ),
      );
    case "getnetworkhashps": {
      const { networkHashps } = await import("./hashrate.server");
      return text(String(await networkHashps(chain)));
    }
    case "getconnectioncount":
      // Only the node knows its own peers.
      if (!rpcConfigured(chain)) return text("node unavailable", 503);
      return text(String(await rpcFor(chain).getconnectioncount()));
    case "getblockhash": {
      const raw = url.searchParams.get("index");
      const idx = Number(raw);
      if (raw == null || raw === "" || !Number.isInteger(idx) || idx < 0 || idx > 100_000_000) {
        return text("index required", 400);
      }
      return text(
        await nodeOr(
          chain,
          (r) => r.getblockhash(idx),
          () => indexerText(chain, `/api/v1/block-height/${idx}`),
        ),
      );
    }
    case "getblock": {
      const hash = url.searchParams.get("hash");
      if (!hash || !HEX64.test(hash)) return text("hash required", 400);
      if (!rpcConfigured(chain)) return passthrough(chain, `/api/v1/block/${hash}`);
      return json(await rpcFor(chain).getblock(hash, 1));
    }
    case "getrawtransaction": {
      const txid = url.searchParams.get("txid");
      if (!txid || !HEX64.test(txid)) return text("txid required", 400);
      const decrypt = url.searchParams.get("decrypt") === "1";
      if (!rpcConfigured(chain)) {
        return passthrough(chain, decrypt ? `/api/v1/tx/${txid}` : `/api/v1/tx/${txid}/hex`);
      }
      const result = await rpcFor(chain).getrawtransaction(txid, decrypt);
      return decrypt ? json(result) : text(String(result));
    }
    case "getmoneysupply": {
      const { getSupply } = await import("./supply.server");
      const s = await getSupply(chain);
      return s == null ? text("supply unavailable", 502) : text(String(s));
    }
    case "getmaxmoney":
      return text(c.legacyMaxMoney);
    case "getvotelist":
      return json([]);
    case "getmasternodecount":
      return text("0");
    default:
      return notFound();
  }
}

/** GET /<chain>/ext/* */
export async function handleExt(chain: UtxoChainId, path: string): Promise<Response> {
  const parts = path.split("/").filter(Boolean);
  const head = parts[0] ?? "";

  switch (head) {
    case "getmoneysupply": {
      const { getSupply } = await import("./supply.server");
      const s = await getSupply(chain);
      return s == null ? text("supply unavailable", 502) : text(String(s));
    }

    case "getcurrentprice": {
      // Shape mirrors the old Iquidus `{last_price_usdt, last_price_usd}`.
      const { getMarketData } = await import("./market.functions");
      const m = await getMarketData({ data: { chain } });
      return json({ last_price_usdt: m.priceUsd, last_price_usd: m.priceUsd });
    }

    case "getnetworkpeers": {
      const { getNetworkPeers } = await import("./chain.functions");
      const peers = await getNetworkPeers({ data: { chain } });
      return peers == null ? text("node unavailable", 503) : json(peers);
    }

    case "getlasttxs": {
      // /ext/getlasttxs/0/{min}/{count}: recent large transfers, answered
      // from the same cached scan that backs the Movement page.
      const { getLargeMovements } = await import("./chain.functions");
      const min = Number(parts[2]);
      const count = Number(parts[3]);
      return json(
        await getLargeMovements({
          data: {
            chain,
            min: Number.isFinite(min) && min > 0 ? min : undefined,
            count: Number.isFinite(count) && count > 0 ? count : undefined,
          },
        }),
      );
    }

    case "getbalance": {
      // /ext/getbalance/{address} → balance in coins (decimal string).
      const address = parts[1];
      if (!address) return text("address required", 400);
      if (!SAFE_ID.test(address)) return text("invalid address", 400);
      const res = await indexer(chain, `/api/v1/address/${address}`);
      if (res.status === 400 || res.status === 404) return text("invalid address", 400);
      if (!res.ok) return text("upstream unavailable", 502);
      const a = (await res.json()) as {
        chain_stats: { funded_txo_sum: number; spent_txo_sum: number };
        mempool_stats: { funded_txo_sum: number; spent_txo_sum: number };
      };
      const sats =
        a.chain_stats.funded_txo_sum -
        a.chain_stats.spent_txo_sum +
        a.mempool_stats.funded_txo_sum -
        a.mempool_stats.spent_txo_sum;
      return text((sats / 1e8).toString());
    }

    case "getaddress":
      if (!parts[1] || !SAFE_ID.test(parts[1])) return text("address required", 400);
      return passthrough(chain, `/api/v1/address/${parts[1]}`);

    case "getaddresstxs":
      if (!parts[1] || !SAFE_ID.test(parts[1])) return text("address required", 400);
      return passthrough(chain, `/api/v1/address/${parts[1]}/txs`);

    case "gettx":
      if (!parts[1] || !HEX64.test(parts[1])) return text("txid required", 400);
      return passthrough(chain, `/api/v1/tx/${parts[1]}`);

    case "getdistribution":
    case "getbasicstats":
    case "getsummary": {
      const { getSupply } = await import("./supply.server");
      const { networkHashps } = await import("./hashrate.server");
      const { getMarketData } = await import("./market.functions");
      const { rpcConfigured, rpcFor } = await import("./rpc.server");
      const [difficulty, blockcount, supply, hashps, market, connections] = await Promise.all([
        nodeOr(
          chain,
          (r) => r.getdifficulty(),
          () => tipDifficulty(chain),
        ),
        nodeOr(
          chain,
          (r) => r.getblockcount(),
          async () => Number(await indexerText(chain, "/api/v1/blocks/tip/height")),
        ),
        getSupply(chain),
        networkHashps(chain).catch(() => null),
        getMarketData({ data: { chain } }).catch(() => null),
        rpcConfigured(chain)
          ? rpcFor(chain)
              .getconnectioncount()
              .catch(() => null)
          : Promise.resolve(null),
      ]);
      return json({
        difficulty,
        difficultyHybrid: "",
        supply,
        hashrate: hashps == null ? null : (hashps / 1e9).toFixed(4),
        lastPrice: market?.priceUsd ?? 0,
        lastUSDPrice: market?.priceUsd ?? 0,
        connections,
        blockcount,
        masternodeCountOnline: 0,
        masternodeCountOffline: 0,
      });
    }

    default:
      return notFound();
  }
}

const SAFE_PATH = /^[A-Za-z0-9_\-./:]{0,300}$/;

export function badProxyPath(splat: string): boolean {
  return !SAFE_PATH.test(splat) || splat.split("/").some((p) => p === ".." || p === ".");
}

/**
 * Same-origin proxy for the mempool indexer. The upstream emits duplicate
 * Access-Control-Allow-Origin headers on several endpoints, which browsers
 * reject; routing through here avoids CORS entirely.
 */
export async function proxyIndexer(
  chain: UtxoChainId,
  pathAndSearch: string,
  method: "GET" | "POST",
  body: BodyInit | null,
): Promise<Response> {
  let upstream: Response;
  try {
    upstream = await fetch(`${UTXO_CHAINS[chain].upstream}${pathAndSearch}`, {
      method,
      body,
      redirect: "manual",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return text("upstream unavailable", 502);
  }
  if (upstream.status >= 300 && upstream.status < 400) return text("Not found", 404);
  const headers = new Headers();
  const ct = upstream.headers.get("content-type");
  if (ct) headers.set("content-type", ct);
  headers.set("access-control-allow-origin", "*");
  headers.set("access-control-allow-methods", "GET, POST, OPTIONS");
  headers.set("access-control-allow-headers", "Content-Type, Authorization");
  headers.set("cache-control", upstream.ok && method === "GET" ? "public, max-age=5" : "no-store");
  headers.set("x-content-type-options", "nosniff");
  return new Response(upstream.body, { status: upstream.status, headers });
}
