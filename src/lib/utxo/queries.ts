import { queryOptions } from "@tanstack/react-query";
import type { UtxoChainId } from "../chains";
import { utxoApi } from "./api";
import {
  getConnectionCount,
  getHashrateHistory,
  getLargeMovements,
  getMoneySupply,
  getNetworkHashps,
  getNetworkPeers,
  getRichlist,
} from "./chain.functions";
import { getMarketData, getMarketTickers, getPriceHistory } from "./market.functions";

// Shared query options for the UTXO chains. Every key starts with the chain
// id so TXC and ISK never share cache entries, and every page that shows the
// same data uses the same key and refresh cadence.

type C = UtxoChainId;

export const blocksQO = (c: C) =>
  queryOptions({
    queryKey: [c, "blocks", "latest"],
    queryFn: () => utxoApi(c).blocks(),
    refetchInterval: 30_000,
  });
export const tipQO = (c: C) =>
  queryOptions({
    queryKey: [c, "blocks", "tip-height"],
    queryFn: () => utxoApi(c).tipHeight(),
    refetchInterval: 30_000,
  });
export const blockQO = (c: C, hash: string) =>
  queryOptions({ queryKey: [c, "block", hash], queryFn: () => utxoApi(c).block(hash) });
export const blockTxidsQO = (c: C, hash: string) =>
  queryOptions({
    queryKey: [c, "block-txids", hash],
    queryFn: () => utxoApi(c).blockTxids(hash),
  });
export const blockHashByHeightQO = (c: C, height: number) =>
  queryOptions({
    queryKey: [c, "block-hash-by-height", height],
    queryFn: () => utxoApi(c).blockHashByHeight(height),
  });
export const txQO = (c: C, txid: string) =>
  queryOptions({ queryKey: [c, "tx", txid], queryFn: () => utxoApi(c).tx(txid) });

export const addressQO = (c: C, address: string) =>
  queryOptions({
    queryKey: [c, "address", address],
    queryFn: () => utxoApi(c).address(address),
    retry: false,
  });
export const addressTxsQO = (c: C, address: string) =>
  queryOptions({
    queryKey: [c, "address-txs", address],
    queryFn: () => utxoApi(c).addressTxs(address),
    retry: false,
  });
export const addressTokensQO = (c: C, address: string) =>
  queryOptions({
    queryKey: [c, "address-tokens", address],
    queryFn: () => utxoApi(c).addressTokens(address),
    retry: false,
  });
export const addressTokenTxsQO = (c: C, address: string) =>
  queryOptions({
    queryKey: [c, "address-token-txs", address],
    queryFn: () => utxoApi(c).addressTokenTxs(address),
    retry: false,
  });

export const feesQO = (c: C) =>
  queryOptions({
    queryKey: [c, "fees"],
    queryFn: () => utxoApi(c).fees(),
    refetchInterval: 30_000,
  });
export const diffQO = (c: C) =>
  queryOptions({
    queryKey: [c, "difficulty-adjustment"],
    queryFn: () => utxoApi(c).difficultyAdjustment(),
    refetchInterval: 60_000,
    staleTime: 30_000,
  });
export const rewardQO = (c: C) =>
  queryOptions({
    queryKey: [c, "mining", "reward-stats", 100],
    queryFn: () => utxoApi(c).rewardStats(100),
    refetchInterval: 120_000,
  });
export const mempoolQO = (c: C) =>
  queryOptions({
    queryKey: [c, "mempool"],
    queryFn: () => utxoApi(c).mempool(),
    refetchInterval: 10_000,
  });
export const mempoolStatsQO = (c: C) =>
  queryOptions({
    queryKey: [c, "mempool", "2h"],
    queryFn: () =>
      utxoApi(c)
        .mempoolStats2h()
        .catch(() => []),
    refetchInterval: 30_000,
  });

export const hashrateQO = (c: C) =>
  queryOptions({
    queryKey: [c, "hashrate", "history", "7d"],
    queryFn: () => getHashrateHistory({ data: { chain: c, period: "7d" } }),
    refetchInterval: 5 * 60_000,
    staleTime: 2 * 60_000,
  });
export const hashpsQO = (c: C) =>
  queryOptions({
    queryKey: [c, "node", "hashps"],
    queryFn: () => getNetworkHashps({ data: { chain: c } }),
    refetchInterval: 60_000,
    retry: 1,
  });
export const supplyQO = (c: C) =>
  queryOptions({
    queryKey: [c, "supply"],
    queryFn: () => getMoneySupply({ data: { chain: c } }),
    refetchInterval: 120_000,
    retry: 1,
  });
export const connQO = (c: C) =>
  queryOptions({
    queryKey: [c, "node", "conn"],
    queryFn: () => getConnectionCount({ data: { chain: c } }),
    refetchInterval: 30_000,
  });
export const peersQO = (c: C) =>
  queryOptions({
    queryKey: [c, "node", "peers"],
    queryFn: () => getNetworkPeers({ data: { chain: c } }),
    refetchInterval: 60_000,
  });
export const movementQO = (c: C) =>
  queryOptions({
    queryKey: [c, "movement", 5000],
    queryFn: () => getLargeMovements({ data: { chain: c, min: 5000, count: 50 } }),
    refetchInterval: 60_000,
  });
export const richlistQO = (c: C) =>
  queryOptions({
    queryKey: [c, "richlist", 500],
    queryFn: () => getRichlist({ data: { chain: c, count: 500 } }),
    refetchInterval: 300_000,
    retry: 1,
  });

export const marketQO = (c: C) =>
  queryOptions({
    queryKey: [c, "market"],
    queryFn: () => getMarketData({ data: { chain: c } }),
    refetchInterval: 60_000,
    retry: 1,
  });
export const priceHistoryQO = (c: C) =>
  queryOptions({
    queryKey: [c, "market", "history"],
    queryFn: () => getPriceHistory({ data: { chain: c } }),
    refetchInterval: 5 * 60_000,
    retry: 1,
  });
export const tickersQO = (c: C) =>
  queryOptions({
    queryKey: [c, "market", "tickers"],
    queryFn: () => getMarketTickers({ data: { chain: c } }),
    refetchInterval: 5 * 60_000,
    retry: 1,
  });

export const tokensQO = (c: C) =>
  queryOptions({
    queryKey: [c, "tokens"],
    queryFn: () => utxoApi(c).tokens(),
    refetchInterval: 60_000,
  });
export const tokenQO = (c: C, id: number) =>
  queryOptions({
    queryKey: [c, "token", id],
    queryFn: () => utxoApi(c).token(id),
    refetchInterval: 60_000,
  });
