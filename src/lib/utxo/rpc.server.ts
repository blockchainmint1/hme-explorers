// Server-only helper for JSON-RPC calls to a chain's own node daemon.
// Import ONLY from inside a server-function `.handler()` body or a server
// route handler body via dynamic import — never at module scope of a route
// file or a `*.functions.ts` module.

import type { UtxoChainId } from "../chains";

type RpcSuccess<T> = { result: T; error: null; id: string | number };
type RpcFailure = { result: null; error: { code: number; message: string }; id: string | number };

// Each chain has its own node, configured with <CHAIN>_RPC_ADDRESS,
// <CHAIN>_RPC_USER and <CHAIN>_RPC_PASSWORD (e.g. TXC_RPC_ADDRESS, ISK_RPC_ADDRESS).
// Read at call time, not import time, so a changed environment needs only a restart.
function env(chain: UtxoChainId, key: "ADDRESS" | "USER" | "PASSWORD"): string {
  return process.env[`${chain.toUpperCase()}_RPC_${key}`] ?? "";
}

/** True when a node is configured for this chain; callers fall back to the indexer otherwise. */
export function rpcConfigured(chain: UtxoChainId): boolean {
  return env(chain, "ADDRESS") !== "";
}

function baseUrl(chain: UtxoChainId): string {
  const raw = env(chain, "ADDRESS");
  if (!raw) throw new Error(`${chain.toUpperCase()}_RPC_ADDRESS not configured`);
  return /^https?:\/\//i.test(raw) ? raw.replace(/\/+$/, "") : `http://${raw.replace(/\/+$/, "")}`;
}

function authHeader(chain: UtxoChainId): string {
  // btoa keeps this portable across server runtimes.
  return "Basic " + btoa(`${env(chain, "USER")}:${env(chain, "PASSWORD")}`);
}

export async function rpc<T = unknown>(
  chain: UtxoChainId,
  method: string,
  params: unknown[] = [],
): Promise<T> {
  const res = await fetch(baseUrl(chain), {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: authHeader(chain),
    },
    body: JSON.stringify({ jsonrpc: "1.0", id: method, method, params }),
    signal: AbortSignal.timeout(8000),
  });
  const text = await res.text();
  let body: RpcSuccess<T> | RpcFailure;
  try {
    body = JSON.parse(text) as RpcSuccess<T> | RpcFailure;
  } catch {
    throw new Error(`rpc ${method} non-JSON response (${res.status}): ${text.slice(0, 200)}`);
  }
  if (body.error) {
    throw new Error(`rpc ${method} failed: ${body.error.message}`);
  }
  return body.result as T;
}

/** Convenience wrappers for the calls used by the legacy mirror, bound to one chain's node. */
export function rpcFor(chain: UtxoChainId) {
  const call = <T>(method: string, params: unknown[] = []) => rpc<T>(chain, method, params);
  return {
    getblockcount: () => call<number>("getblockcount"),
    getdifficulty: () => call<number>("getdifficulty"),
    getconnectioncount: () => call<number>("getconnectioncount"),
    getnetworkhashps: (blocks?: number, height?: number) =>
      call<number>("getnetworkhashps", [blocks ?? 120, height ?? -1]),
    getblockhash: (height: number) => call<string>("getblockhash", [height]),
    getblock: (hash: string, verbosity: 0 | 1 | 2 = 1) =>
      call<unknown>("getblock", [hash, verbosity]),
    getrawtransaction: (txid: string, verbose = true) =>
      call<unknown>("getrawtransaction", [txid, verbose]),
    getpeerinfo: () => call<RpcPeer[]>("getpeerinfo"),
    getblockchaininfo: () => call<RpcChainInfo>("getblockchaininfo"),
    getmininginfo: () => call<RpcMiningInfo>("getmininginfo"),
  };
}

export interface RpcPeer {
  id: number;
  addr: string;
  addrlocal?: string;
  services?: string;
  lastsend?: number;
  lastrecv?: number;
  conntime?: number;
  timeoffset?: number;
  version?: number;
  subver?: string;
  inbound?: boolean;
  startingheight?: number;
  synced_blocks?: number;
  synced_headers?: number;
}

export interface RpcTxOutSet {
  height: number;
  bestblock: string;
  transactions: number;
  txouts: number;
  bogosize?: number;
  hash_serialized_2?: string;
  disk_size?: number;
  total_amount: number; // whole coins
}

export interface RpcChainInfo {
  chain: string;
  blocks: number;
  headers: number;
  bestblockhash: string;
  difficulty: number;
  mediantime: number;
  verificationprogress: number;
  size_on_disk?: number;
}

export interface RpcMiningInfo {
  blocks: number;
  difficulty: number;
  networkhashps: number;
  pooledtx: number;
  chain: string;
}
