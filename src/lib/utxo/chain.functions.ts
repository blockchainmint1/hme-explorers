import { createServerFn } from "@tanstack/react-start";
import { assertUtxoChain, UTXO_CHAINS, type UtxoChainId } from "../chains";

// Server functions for the UTXO chains (TXC, ISK). Every one takes the chain
// as input and is answered from that chain's own node RPC or mempool indexer.
// Node-backed values return null when the node is unreachable or not
// configured: an outage must never read as zero.

export interface NetworkPeer {
  createdAt: string;
  address: string;
  port: string;
  protocol: string;
  version: string;
  country: string;
  country_code: string;
}

export interface LargeMovement {
  blockindex: number;
  blockhash: string;
  txid: string;
  recipients: number;
  amount: number;
  timestamp: number;
}

export interface RichlistEntry {
  rank: number;
  address: string;
  balance: number;
  percent: number;
}

export interface HashrateHistory {
  hashrates: { timestamp: number; avgHashrate: number }[];
  currentHashrate: number;
}

type ChainInput = { chain: string };
const chainOnly = (input: ChainInput) => ({ chain: assertUtxoChain(input?.chain) });

async function indexerJson<T>(chain: UtxoChainId, path: string): Promise<T> {
  const r = await fetch(`${UTXO_CHAINS[chain].upstream}${path}`, {
    headers: { accept: "application/json" },
    redirect: "manual",
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error(`${r.status} ${path}`);
  return r.json() as Promise<T>;
}

export const getConnectionCount = createServerFn({ method: "GET" })
  .inputValidator(chainOnly)
  .handler(async ({ data: { chain } }): Promise<number | null> => {
    const { rpcFor, rpcConfigured } = await import("./rpc.server");
    if (!rpcConfigured(chain)) return null;
    const { cached } = await import("../cache.server");
    return cached(`${chain}:conn`, 30_000, () => rpcFor(chain).getconnectioncount()).catch(
      () => null,
    );
  });

export const getNetworkHashps = createServerFn({ method: "GET" })
  .inputValidator(chainOnly)
  .handler(async ({ data: { chain } }): Promise<number | null> => {
    const { cached } = await import("../cache.server");
    const { networkHashps } = await import("./hashrate.server");
    return cached(`${chain}:hashps`, 60_000, () => networkHashps(chain)).catch(() => null);
  });

// Circulating supply straight from the mempool indexer (cached). null = unavailable.
export const getMoneySupply = createServerFn({ method: "GET" })
  .inputValidator(chainOnly)
  .handler(async ({ data: { chain } }): Promise<number | null> => {
    const { getSupply } = await import("./supply.server");
    return getSupply(chain);
  });

type HashratePeriod = "7d" | "1m" | "3m" | "6m" | "1y" | "3y";
const PERIODS: HashratePeriod[] = ["7d", "1m", "3m", "6m", "1y", "3y"];

export const getHashrateHistory = createServerFn({ method: "GET" })
  .inputValidator((input: ChainInput & { period?: HashratePeriod }) => ({
    chain: assertUtxoChain(input?.chain),
    period: PERIODS.includes(input?.period as HashratePeriod)
      ? (input.period as HashratePeriod)
      : ("7d" as HashratePeriod),
  }))
  .handler(async ({ data }): Promise<HashrateHistory> => {
    const { cached } = await import("../cache.server");
    const { hashrateHistory } = await import("./hashrate.server");
    return cached(`${data.chain}:hashrate:${data.period}`, 10 * 60_000, () =>
      hashrateHistory(data.chain, data.period),
    ).catch(() => ({ hashrates: [], currentHashrate: 0 }));
  });

export const getNetworkPeers = createServerFn({ method: "GET" })
  .inputValidator(chainOnly)
  .handler(async ({ data: { chain } }): Promise<NetworkPeer[] | null> => {
    const { rpcFor, rpcConfigured } = await import("./rpc.server");
    if (!rpcConfigured(chain)) return null;
    const { peerRows } = await import("./peers.server");
    const { cached } = await import("../cache.server");
    const peers = await cached(`${chain}:peers`, 60_000, () => rpcFor(chain).getpeerinfo()).catch(
      () => null,
    );
    return peers ? peerRows(peers) : null;
  });

export const getLargeMovements = createServerFn({ method: "GET" })
  .inputValidator((input: ChainInput & { min?: number; count?: number }) => ({
    chain: assertUtxoChain(input?.chain),
    min: Math.max(1, Number(input?.min) || 5000),
    count: Math.min(200, Math.max(1, Number(input?.count) || 50)),
  }))
  .handler(async ({ data }): Promise<LargeMovement[]> => {
    // Scan the most recent ~45 blocks for large transfers. Cached 2 minutes
    // so visitor traffic never multiplies upstream calls.
    const { cached } = await import("../cache.server");
    const all = await cached(`${data.chain}:movement-scan`, 120_000, () =>
      scanRecentMovements(data.chain),
    ).catch(() => []);
    return all.filter((m) => m.amount >= data.min).slice(0, data.count);
  });

async function scanRecentMovements(chain: UtxoChainId): Promise<LargeMovement[]> {
  type B = { id: string; height: number; timestamp: number; tx_count: number };
  type T = { txid: string; vin: { is_coinbase: boolean }[]; vout: { value: number }[] };
  const first = await indexerJson<B[]>(chain, "/api/v1/blocks");
  const blocks = [...first];
  for (let i = 0; i < 2 && blocks.length; i++) {
    const next = blocks[blocks.length - 1].height - 1;
    if (next < 0) break;
    blocks.push(...(await indexerJson<B[]>(chain, `/api/v1/blocks/${next}`)));
  }
  const out: LargeMovement[] = [];
  await Promise.all(
    blocks
      .filter((b) => b.tx_count > 1)
      .map(async (b) => {
        const txs = await indexerJson<T[]>(chain, `/api/v1/block/${b.id}/txs`).catch(
          () => [] as T[],
        );
        for (const t of txs) {
          if (t.vin.some((v) => v.is_coinbase)) continue;
          const amount = t.vout.reduce((s, v) => s + v.value, 0) / 1e8;
          if (amount < 1000) continue;
          out.push({
            blockindex: b.height,
            blockhash: b.id,
            txid: t.txid,
            recipients: t.vout.length,
            amount,
            timestamp: b.timestamp,
          });
        }
      }),
  );
  return out.sort((x, y) => y.blockindex - x.blockindex);
}

interface UpstreamRichlist {
  computed_at: number;
  indexed_tip: number;
  total_entries: number;
  entries: { address: string; balance: number; utxo_count: number }[];
}

export const getRichlist = createServerFn({ method: "GET" })
  .inputValidator((input: ChainInput & { count?: number }) => ({
    chain: assertUtxoChain(input?.chain),
    count: Math.min(500, Math.max(1, Number(input?.count) || 100)),
  }))
  .handler(
    async ({
      data,
    }): Promise<{
      entries: RichlistEntry[];
      source: string;
      supplySats: number;
      indexedTip: number;
    }> => {
      const snap = await indexerJson<UpstreamRichlist>(
        data.chain,
        `/api/address/_richlist?limit=${data.count}`,
      ).catch(() => null);
      if (!snap) return { entries: [], source: "none", supplySats: 0, indexedTip: 0 };
      const { getSupply } = await import("./supply.server");
      const supply = (await getSupply(data.chain)) ?? 0;
      // Fallback: sum of returned balances if supply lookup fails (will under-report).
      const supplySats =
        supply > 0 ? Math.round(supply * 1e8) : snap.entries.reduce((acc, e) => acc + e.balance, 0);
      const entries: RichlistEntry[] = snap.entries.map((e, idx) => ({
        rank: idx + 1,
        address: e.address,
        balance: e.balance,
        percent: supplySats > 0 ? (e.balance / supplySats) * 100 : 0,
      }));
      return { entries, source: "indexer", supplySats, indexedTip: snap.indexed_tip };
    },
  );
