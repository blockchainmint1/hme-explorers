import { UTXO_CHAINS, type UtxoChainId } from "../chains";
import type { HashrateHistory } from "./chain.functions";

// Hashrate for the UTXO chains. Two data paths, chosen per chain in the
// registry and falling back to each other:
//   "indexer" — GET /api/v1/mining/hashrate?window=… (computed from headers)
//   "node"    — sample the chain's own node, else sample block headers from
//               the indexer, else derive from its difficulty-adjustment series:
//                 H ≈ difficulty * 2^32 / avg_block_time

type Period = "7d" | "1m" | "3m" | "6m" | "1y" | "3y";
type Point = { timestamp: number; avgHashrate: number };
type Adjustment = [time: number, height: number, difficulty: number, adjustment: number];

const INDEXER_WINDOW: Record<Period, string> = {
  "7d": "1w",
  "1m": "1m",
  "3m": "3m",
  "6m": "1y",
  "1y": "1y",
  "3y": "1y",
};

async function indexer<T>(chain: UtxoChainId, path: string): Promise<T> {
  const res = await fetch(`${UTXO_CHAINS[chain].upstream}${path}`, {
    headers: { accept: "application/json" },
    redirect: "manual",
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok || !(res.headers.get("content-type") ?? "").includes("json"))
    throw new Error(`${res.status} ${path}`);
  return res.json() as Promise<T>;
}

async function indexerText(chain: UtxoChainId, path: string): Promise<string> {
  const res = await fetch(`${UTXO_CHAINS[chain].upstream}${path}`, {
    redirect: "manual",
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`${res.status} ${path}`);
  return (await res.text()).trim();
}

async function fromIndexerSeries(chain: UtxoChainId, period: Period): Promise<HashrateHistory> {
  const j = await indexer<{ currentHashrate?: number; hashrates?: Point[] }>(
    chain,
    `/api/v1/mining/hashrate?window=${INDEXER_WINDOW[period]}`,
  );
  const points = (j.hashrates ?? [])
    .filter((p) => p && p.timestamp > 0 && Number.isFinite(p.avgHashrate))
    .sort((a, b) => a.timestamp - b.timestamp);
  if (!points.length && !j.currentHashrate) throw new Error("empty hashrate series");
  return {
    hashrates: points,
    currentHashrate: j.currentHashrate ?? points[points.length - 1]?.avgHashrate ?? 0,
  };
}

// 7-day view: sample the node every 12 hours (240 three-minute blocks).
async function fromNodeSamples(chain: UtxoChainId): Promise<HashrateHistory> {
  const { rpcFor } = await import("./rpc.server");
  const node = rpcFor(chain);
  const tip = await node.getblockcount();
  const step = Math.round((12 * 3600) / UTXO_CHAINS[chain].blockTimeSec);
  const heights = Array.from({ length: 16 }, (_, i) => tip - (15 - i) * step).filter((h) => h > 0);
  const blocks = await Promise.all(
    heights.map(async (h) => {
      const hash = await node.getblockhash(h);
      return (await node.getblock(hash, 1)) as { time: number; difficulty: number };
    }),
  );
  const out: Point[] = [];
  for (let i = 1; i < blocks.length; i++) {
    const dt = (blocks[i].time - blocks[i - 1].time) / step;
    if (dt > 0)
      out.push({ timestamp: blocks[i].time, avgHashrate: (blocks[i].difficulty * 2 ** 32) / dt });
  }
  if (out.length < 2) throw new Error("not enough node samples");
  return { hashrates: out, currentHashrate: out[out.length - 1].avgHashrate };
}

// The same 7-day sampling without a node: the indexer returns a block's
// time and difficulty for any height.
async function fromIndexerSamples(chain: UtxoChainId): Promise<HashrateHistory> {
  type B = { height: number; timestamp: number; difficulty: number };
  const tip = Number(await indexerText(chain, "/api/v1/blocks/tip/height"));
  if (!Number.isSafeInteger(tip)) throw new Error("no tip height");
  const step = Math.round((12 * 3600) / UTXO_CHAINS[chain].blockTimeSec);
  const heights = Array.from({ length: 15 }, (_, i) => tip - (14 - i) * step).filter((h) => h > 0);
  const blocks = await Promise.all(
    heights.map(async (h) => {
      const page = await indexer<B[]>(chain, `/api/v1/blocks/${h}`);
      const block = page.find((b) => b.height === h) ?? page[0];
      if (!block) throw new Error(`no block at ${h}`);
      return block;
    }),
  );
  const out: Point[] = [];
  for (let i = 1; i < blocks.length; i++) {
    const dt = (blocks[i].timestamp - blocks[i - 1].timestamp) / step;
    if (dt > 0) {
      out.push({
        timestamp: blocks[i].timestamp,
        avgHashrate: (blocks[i].difficulty * 2 ** 32) / dt,
      });
    }
  }
  if (out.length < 2) throw new Error("not enough indexer samples");
  return { hashrates: out, currentHashrate: out[out.length - 1].avgHashrate };
}

async function fromAdjustments(chain: UtxoChainId, period: Period): Promise<HashrateHistory> {
  const upstreamPeriod = period === "7d" ? "1m" : period;
  const raw = await indexer<Adjustment[]>(
    chain,
    `/api/v1/mining/difficulty-adjustments/${upstreamPeriod}`,
  );
  // Sort ascending by time so we can walk pairs chronologically.
  let sorted = [...raw].sort((a, b) => a[0] - b[0]);
  if (period === "7d") {
    const latest = sorted[sorted.length - 1]?.[0] ?? 0;
    const recent = sorted.filter(([t]) => t >= latest - 7 * 24 * 60 * 60);
    // Keep one earlier retarget so a quiet week still yields a line.
    if (recent.length >= 2) sorted = recent;
    else sorted = sorted.slice(-3);
  }
  const points: Point[] = [];
  for (let i = 1; i < sorted.length; i++) {
    // Between two adjacent retargets the difficulty in effect is the older entry's.
    const [tPrev, hPrev, dPrev] = sorted[i - 1];
    const [tNow, hNow] = sorted[i];
    const dt = tNow - tPrev;
    const dh = hNow - hPrev;
    if (dt <= 0 || dh <= 0) continue;
    points.push({ timestamp: tNow, avgHashrate: (dPrev * 2 ** 32) / (dt / dh) });
  }
  // Current hashrate: latest difficulty against the target block time,
  // matching what `getnetworkhashps` reports.
  const latest = sorted[sorted.length - 1];
  const currentHashrate = latest ? (latest[2] * 2 ** 32) / UTXO_CHAINS[chain].blockTimeSec : 0;
  return { hashrates: points, currentHashrate };
}

export async function hashrateHistory(
  chain: UtxoChainId,
  period: Period,
): Promise<HashrateHistory> {
  const { rpcConfigured } = await import("./rpc.server");
  const attempts: (() => Promise<HashrateHistory>)[] = [];
  if (UTXO_CHAINS[chain].hashrateSource === "indexer") {
    attempts.push(() => fromIndexerSeries(chain, period));
  } else if (period === "7d" && rpcConfigured(chain)) {
    attempts.push(() => fromNodeSamples(chain));
  }
  if (period === "7d") attempts.push(() => fromIndexerSamples(chain));
  attempts.push(() => fromAdjustments(chain, period));
  if (UTXO_CHAINS[chain].hashrateSource !== "indexer")
    attempts.push(() => fromIndexerSeries(chain, period));
  let last: unknown;
  for (const attempt of attempts) {
    try {
      return await attempt();
    } catch (e) {
      last = e;
    }
  }
  throw last ?? new Error("no hashrate source");
}

/** Current network hashrate in H/s: the node's own estimate, else the indexer's. */
export async function networkHashps(chain: UtxoChainId): Promise<number> {
  const { rpcFor, rpcConfigured } = await import("./rpc.server");
  if (rpcConfigured(chain)) {
    try {
      return await rpcFor(chain).getnetworkhashps();
    } catch (e) {
      console.error(`${chain} getnetworkhashps failed, using indexer`, e);
    }
  }
  const history = await hashrateHistory(chain, "7d");
  if (!(history.currentHashrate > 0)) throw new Error("hashrate unavailable");
  return history.currentHashrate;
}
