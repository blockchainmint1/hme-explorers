import { queryOptions } from "@tanstack/react-query";
import { ZCU_UPSTREAM, ZCU_ADDRESS, ZCU_BLOCK_ID, ZCU_HASH, parsePage } from "./config";
import { ApiUnavailableError, requestJson } from "./http";
export { ApiUnavailableError } from "./http";
export { formatBytes, shortHash, timeAgo } from "../format";
// Browser reads go through the same-origin, allowlisted proxy at /zcu/api/v1/*.
const BASE = typeof window === "undefined" ? ZCU_UPSTREAM : "/zcu";

async function get<T>(path: string): Promise<T> {
  return requestJson<T>(`${BASE}${path}`);
}

export interface ZcuBlock {
  number: number;
  hash: string;
  parentHash: string;
  timestamp: number;
  miner: string;
  difficulty: string;
  totalDifficulty: string;
  gasUsed: number;
  gasLimit: number;
  baseFeePerGas: string;
  size: number;
  txCount: number;
  nonce: string;
  extraData: string;
  stateRoot: string;
  transactions?: string[] | ZcuTransaction[];
  feesWei?: string;
}

export interface ZcuTransaction {
  hash?: string;
  txHash?: string;
  transactionHash?: string;
  blockHash?: string | null;
  blockNumber?: number | null;
  from?: string;
  to?: string | null;
  value?: string;
  gas?: string | number;
  gasLimit?: string | number;
  gasUsed?: string | number;
  gasPrice?: string | null;
  maxFeePerGas?: string | null;
  maxPriorityFeePerGas?: string | null;
  nonce?: number | string;
  input?: string;
  status?: boolean | number | string | null;
  timestamp?: number;
  feeWei?: string;
  fee?: string;
  txIndex?: number;
  transactionIndex?: number;
  contractAddress?: string | null;
  direction?: string;
  logs?: { address: string; topics: string[]; data: string; logIndex?: number }[];
}

export interface ZcuAddress {
  address: string;
  balance: string;
  nonce: number;
  isContract: boolean;
  codeSize: number;
  history: {
    available: boolean;
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
    transactions: ZcuTransaction[];
  };
}

export interface ZcuMempool {
  pending: number;
  queued: number;
  txs: ZcuTransaction[];
  buckets: { minGwei: number; maxGwei: number | null; count: number; gasTotal: number }[];
}

export interface ZcuRichlistEntry {
  rank?: number;
  address: string;
  balance: string;
  percentage?: number;
  percent?: number;
  isContract?: boolean;
  shareBps?: number;
  txCount?: number;
  firstSeenBlock?: number;
}

export interface ZcuRichlist {
  entries: ZcuRichlistEntry[];
  totalSupply?: string;
  indexedAt?: number;
  indexedBlock?: number;
  indexedSupply?: string;
}

interface RichlistResponse {
  holders?: ZcuRichlistEntry[];
  entries?: ZcuRichlistEntry[];
  indexedSupply?: string;
  totalSupply?: string;
}

export function normalizeRichlist(raw: RichlistResponse | ZcuRichlistEntry[]): ZcuRichlist {
  const entries = Array.isArray(raw) ? raw : (raw.holders ?? raw.entries);
  if (!Array.isArray(entries))
    throw new ApiUnavailableError("The richlist response is invalid.", 502);
  return {
    ...(Array.isArray(raw) ? {} : raw),
    entries: entries.slice(0, 500).map((entry) => ({
      ...entry,
      percentage:
        entry.shareBps != null ? entry.shareBps / 100 : (entry.percentage ?? entry.percent),
    })),
  };
}

export interface BlockDetails {
  block: ZcuBlock;
  transactions: ZcuTransaction[];
  transactionsAvailable: boolean;
}

export function normalizeBlockTransactions(raw: {
  txs?: ZcuTransaction[];
  transactions?: ZcuTransaction[];
}): ZcuTransaction[] {
  const transactions = raw.txs ?? raw.transactions;
  if (!Array.isArray(transactions))
    throw new ApiUnavailableError("The block transaction response is invalid.", 502);
  return transactions;
}

function validateId(value: string, pattern: RegExp): string {
  if (!pattern.test(value)) throw new ApiUnavailableError("Invalid ZCU identifier.", 400);
  return value;
}

export const api = {
  blocks: () => get<ZcuBlock[]>("/api/v1/blocks"),
  block: (hashOrNumber: string | number) =>
    get<ZcuBlock>(`/api/v1/block/${validateId(String(hashOrNumber), ZCU_BLOCK_ID)}`),
  blockDetails: async (id: string): Promise<BlockDetails> => {
    const block = await api.block(id);
    try {
      const raw = await get<{
        block: ZcuBlock;
        txs?: ZcuTransaction[];
        transactions?: ZcuTransaction[];
      }>(`/api/v1/block/${id}/txs`);
      return {
        block: { ...block, feesWei: raw.block?.feesWei },
        transactions: normalizeBlockTransactions(raw),
        transactionsAvailable: true,
      };
    } catch {
      return { block, transactions: [], transactionsAvailable: false };
    }
  },
  tx: (hash: string) => get<ZcuTransaction>(`/api/v1/tx/${validateId(hash, ZCU_HASH)}`),
  address: (address: string, page = 1) =>
    get<ZcuAddress>(`/api/v1/address/${validateId(address, ZCU_ADDRESS)}?page=${parsePage(page)}`),
  mempool: () => get<ZcuMempool>("/api/v1/mempool"),
  richlist: async () =>
    normalizeRichlist(await get<RichlistResponse>("/api/v1/richlist?limit=500")),
};

export const blocksQO = queryOptions({
  queryKey: ["zcu", "blocks"],
  queryFn: api.blocks,
  refetchInterval: 15_000,
  staleTime: 5_000,
  retry: false,
});
export const mempoolQO = queryOptions({
  queryKey: ["zcu", "mempool"],
  queryFn: api.mempool,
  refetchInterval: 10_000,
  staleTime: 5_000,
  retry: false,
});
export const richlistQO = queryOptions({
  queryKey: ["zcu", "richlist"],
  queryFn: api.richlist,
  refetchInterval: 300_000,
  staleTime: 30_000,
  retry: false,
});
export const blockQO = (id: string) =>
  queryOptions({
    queryKey: ["zcu", "block-details", id],
    queryFn: () => api.blockDetails(id),
    retry: false,
  });
export const txQO = (hash: string) =>
  queryOptions({ queryKey: ["zcu", "tx", hash], queryFn: () => api.tx(hash), retry: false });
export const addressQO = (address: string, page = 1) =>
  queryOptions({
    queryKey: ["zcu", "address", address, page],
    queryFn: () => api.address(address, page),
    retry: false,
  });

export function transactionStatus(tx: ZcuTransaction): string {
  if (tx.status === true || tx.status === 1 || tx.status === "1" || tx.status === "0x1")
    return "Success";
  if (tx.status === false || tx.status === 0 || tx.status === "0" || tx.status === "0x0")
    return "Failed";
  return tx.blockNumber == null ? "Pending" : "Included · status unavailable";
}

export function richlistDistribution(
  data: ZcuRichlist,
): { top100: number; next400: number; rest: number } | null {
  try {
    const supply = BigInt(data.indexedSupply ?? data.totalSupply ?? "");
    if (supply <= 0n) return null;
    const sum = (entries: ZcuRichlistEntry[]) =>
      entries.reduce((total, entry) => total + BigInt(entry.balance), 0n);
    const top = sum(data.entries.slice(0, 100));
    const next = sum(data.entries.slice(100, 500));
    if (top < 0n || next < 0n || top + next > supply) return null;
    const percent = (value: bigint) => Number((value * 100_000_000n) / supply) / 1_000_000;
    return { top100: percent(top), next400: percent(next), rest: percent(supply - top - next) };
  } catch {
    return null;
  }
}

export function exactZcuAmount(value: string): string {
  if (!/^\d+$/.test(value)) throw new ApiUnavailableError("Invalid ZCU balance received.", 502);
  const wei = BigInt(value);
  const fraction = (wei % 1_000_000_000_000_000_000n)
    .toString()
    .padStart(18, "0")
    .replace(/0+$/, "");
  return `${wei / 1_000_000_000_000_000_000n}${fraction ? `.${fraction}` : ""}`;
}

export function formatDuration(seconds: number): string {
  return seconds < 60 ? `${seconds.toFixed(1)} sec` : `${(seconds / 60).toFixed(2)} min`;
}
export function transactionHash(tx: ZcuTransaction): string {
  return tx.hash ?? tx.txHash ?? tx.transactionHash ?? "";
}

export function blockTransactions(block: ZcuBlock): ZcuTransaction[] {
  return (block.transactions ?? []).filter((tx): tx is ZcuTransaction => typeof tx !== "string");
}

export function blockTransactionHashes(block: ZcuBlock): string[] {
  return (block.transactions ?? [])
    .map((tx) => (typeof tx === "string" ? tx : transactionHash(tx)))
    .filter(Boolean);
}

export function formatZcu(
  value: string | bigint | number | null | undefined,
  maximumFractionDigits = 6,
): string {
  if (value == null || value === "") return "—";
  try {
    const wei = typeof value === "bigint" ? value : BigInt(String(value));
    const negative = wei < 0n;
    const absolute = negative ? -wei : wei;
    const whole = absolute / 1_000_000_000_000_000_000n;
    const fraction = (absolute % 1_000_000_000_000_000_000n)
      .toString()
      .padStart(18, "0")
      .slice(0, maximumFractionDigits)
      .replace(/0+$/, "");
    return `${negative ? "-" : ""}${whole.toLocaleString()}${fraction ? `.${fraction}` : ""} ZCU`;
  } catch {
    return "—";
  }
}

export function formatGwei(value: string | number | null | undefined): string {
  if (value == null || value === "") return "—";
  const numeric = Number(value) / 1e9;
  return Number.isFinite(numeric)
    ? `${numeric.toLocaleString(undefined, { maximumFractionDigits: 9 })} Gwei`
    : "—";
}

export function formatDifficulty(value: string | number): string {
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  return new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 2 }).format(
    number,
  );
}

export function formatGasPercent(used: number, limit: number): string {
  return limit > 0 ? `${((used / limit) * 100).toFixed(2)}%` : "0.00%";
}

export function averageBlockTime(blocks: ZcuBlock[]): number {
  if (blocks.length < 2) return 0;
  const ordered = [...blocks].sort((a, b) => b.number - a.number);
  const elapsed = ordered[0].timestamp - ordered[ordered.length - 1].timestamp;
  const intervals = Math.max(1, ordered[0].number - ordered[ordered.length - 1].number);
  return Math.max(0, elapsed / intervals);
}

export function minerName(extraData: string): string | null {
  if (!extraData?.startsWith("0x")) return null;
  try {
    const bytes = extraData.slice(2).match(/.{2}/g) ?? [];
    const ascii = bytes.map((hex) => String.fromCharCode(parseInt(hex, 16))).join("");
    const match = ascii.match(/[A-Za-z0-9][A-Za-z0-9._-]{2,24}\.[A-Za-z]{2,6}(?![A-Za-z])/i);
    return match?.[0] ?? null;
  } catch {
    return null;
  }
}
