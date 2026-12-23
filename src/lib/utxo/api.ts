import { UTXO_CHAINS, type UtxoChainId } from "../chains";

// In the browser we hit the same-origin proxy at /<chain>/api/v1/* (see
// src/routes/$chain/api.v1.$.ts) — the upstream mempool nodes emit duplicate
// CORS headers on several endpoints which browsers reject. On the server we
// call the upstream directly.
function base(chain: UtxoChainId): string {
  return typeof window === "undefined" ? UTXO_CHAINS[chain].upstream : `/${chain}`;
}

export class NotFoundError extends Error {}

async function fetchOk(chain: UtxoChainId, path: string): Promise<Response> {
  const res = await fetch(`${base(chain)}${path}`, {
    headers: { accept: "application/json, text/plain" },
    redirect: "manual",
    signal: AbortSignal.timeout(12_000),
  });
  const redirected = res.type === "opaqueredirect" || (res.status >= 300 && res.status < 400);
  if (redirected || res.status === 404 || res.status === 400)
    throw new NotFoundError(`${res.status} — ${path}`);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} — ${path}`);
  return res;
}

// JSON endpoints: refuse anything that isn't JSON (e.g. a redirect to an HTML page).
async function getJson<T>(chain: UtxoChainId, path: string): Promise<T> {
  const res = await fetchOk(chain, path);
  const ct = res.headers.get("content-type") ?? "";
  if (!ct.includes("json")) throw new Error(`Unexpected response for ${path}`);
  return res.json() as Promise<T>;
}

async function getTextBody(chain: UtxoChainId, path: string): Promise<string> {
  return (await fetchOk(chain, path)).text();
}

const seg = (s: string) => encodeURIComponent(s);

export interface Block {
  id: string;
  height: number;
  version: number;
  timestamp: number;
  tx_count: number;
  size: number;
  weight: number;
  merkle_root: string;
  previousblockhash: string;
  mediantime: number;
  nonce: number;
  bits: number;
  difficulty: number;
  extras?: {
    pool?: { id: number; name: string; slug: string };
    reward?: number;
    totalFees?: number;
    avgFee?: number;
    medianFee?: number;
  };
}

export interface TxVin {
  txid: string;
  vout: number;
  prevout: TxVout | null;
  scriptsig: string;
  scriptsig_asm: string;
  is_coinbase: boolean;
  sequence: number;
}

export interface TxVout {
  scriptpubkey: string;
  scriptpubkey_asm: string;
  scriptpubkey_type: string;
  scriptpubkey_address?: string;
  value: number;
}

export interface Tx {
  txid: string;
  version: number;
  locktime: number;
  vin: TxVin[];
  vout: TxVout[];
  size: number;
  weight: number;
  fee: number;
  status: {
    confirmed: boolean;
    block_height?: number;
    block_hash?: string;
    block_time?: number;
  };
}

export interface AddressInfo {
  address: string;
  chain_stats: {
    funded_txo_count: number;
    funded_txo_sum: number;
    spent_txo_count: number;
    spent_txo_sum: number;
    tx_count: number;
  };
  mempool_stats: {
    funded_txo_count: number;
    funded_txo_sum: number;
    spent_txo_count: number;
    spent_txo_sum: number;
    tx_count: number;
  };
}

export interface RecommendedFees {
  fastestFee: number;
  halfHourFee: number;
  hourFee: number;
  economyFee: number;
  minimumFee: number;
}

export interface DifficultyAdjustment {
  progressPercent: number;
  difficultyChange: number;
  estimatedRetargetDate: number;
  remainingBlocks: number;
  remainingTime: number;
  /** TXC: previous retarget's percent change. ISK: previous retarget height. */
  previousRetarget: number;
  nextRetargetHeight: number;
  timeAvg: number;
  adjustedTimeAvg: number;
}

export interface HashrateResponse {
  hashrates: { timestamp: number; avgHashrate: number }[];
  difficulty: { timestamp: number; difficulty: number; height: number }[];
  currentHashrate: number;
  currentDifficulty: number;
}

function createApi(chain: UtxoChainId) {
  const get = <T>(path: string) => getJson<T>(chain, path);
  const getText = (path: string) => getTextBody(chain, path);
  return {
    tipHeight: async () => Number(await getText(`/api/v1/blocks/tip/height`)),
    blocks: (startHeight?: number) =>
      get<Block[]>(startHeight != null ? `/api/v1/blocks/${startHeight}` : `/api/v1/blocks`),
    block: (hash: string) => get<Block>(`/api/v1/block/${seg(hash)}`),
    blockTxids: (hash: string) => get<string[]>(`/api/v1/block/${seg(hash)}/txids`),
    blockHashByHeight: async (height: number) =>
      (await getText(`/api/v1/block-height/${height}`)).trim(),
    tx: (txid: string) => get<Tx>(`/api/v1/tx/${seg(txid)}`),
    address: (address: string) => get<AddressInfo>(`/api/v1/address/${seg(address)}`),
    addressTxs: (address: string) => get<Tx[]>(`/api/v1/address/${seg(address)}/txs`),
    fees: () => get<RecommendedFees>(`/api/v1/fees/recommended`),
    difficultyAdjustment: () => get<DifficultyAdjustment>(`/api/v1/difficulty-adjustment`),
    mempool: () => get<MempoolInfo>(`/api/v1/mempool`),
    mempoolStats2h: () => get<MempoolStatPoint[]>(`/api/v1/statistics/2h`),
    rewardStats: (n = 100) => get<RewardStats>(`/api/v1/mining/reward-stats/${n}`),
    // Omni-Layer token endpoints (indexed by the mempool backend's token scanner)
    tokens: () => get<TokenListResponse>(`/api/v1/address/_tokens`),
    token: (id: number, limit = 100) =>
      get<TokenDetailResponse>(`/api/v1/address/_token/${id}?limit=${limit}`),
    addressTokens: (address: string) =>
      get<AddressTokensResponse>(`/api/v1/address/${seg(address)}/tokens`),
    addressTokenTxs: (address: string) =>
      get<AddressTokenTxsResponse>(`/api/v1/address/${seg(address)}/token-txs`),
  };
}

export type UtxoApi = ReturnType<typeof createApi>;
const apis: Partial<Record<UtxoChainId, UtxoApi>> = {};

/** Typed reads for one UTXO chain's mempool-compatible API. */
export function utxoApi(chain: UtxoChainId): UtxoApi {
  return (apis[chain] ??= createApi(chain));
}

export interface OmniStatus {
  omni_height: number;
  indexed_tip: number;
  synced: boolean;
}

export interface TokenProperty {
  id: number;
  ecosystem: number;
  divisible: boolean;
  managed: boolean;
  name: string;
  category: string;
  subcategory: string;
  url: string;
  data: string;
  issuer: string;
  create_txid: string;
  height: number;
  holders: number;
}

export interface TokenListResponse extends OmniStatus {
  properties: TokenProperty[];
}

export interface TokenDetailResponse extends OmniStatus {
  property: TokenProperty;
  holders: number;
  top: { address: string; balance_raw: string; balance: string }[];
}

export interface AddressTokenBalance {
  property_id: number;
  name: string;
  divisible: boolean;
  ecosystem: number;
  balance_raw: string;
  balance: string;
}

export interface AddressTokensResponse extends OmniStatus {
  address: string;
  tokens: AddressTokenBalance[];
}

export interface AddressTokenTx {
  txid: string;
  height: number;
  type: number;
  sender: string;
  reference: string | null;
  valid: number;
  reason: string | null;
  detail: { property_id?: number; amount?: string; to?: string } | null;
}

export interface AddressTokenTxsResponse extends OmniStatus {
  address: string;
  txs: AddressTokenTx[];
}

export interface MempoolInfo {
  count: number;
  vsize: number;
  total_fee: number | null;
  fee_histogram: [number, number][];
}

export interface MempoolStatPoint {
  added: number;
  count: number;
  vbytes_per_second: number;
  mempool_byte_weight: number;
  total_fee: number;
  min_fee: number;
  vsizes: number[];
}

// Every field is null on nodes whose reward index has not been built.
export interface RewardStats {
  startBlock: number | null;
  endBlock: number | null;
  totalReward: string | null;
  totalFee: string | null;
  totalTx: string | null;
}
