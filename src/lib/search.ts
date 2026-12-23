import { CHAIN_IDS, UTXO_CHAINS, UTXO_CHAIN_IDS, type ChainId } from "./chains";

// Universal search: work out what a query can be, and on which chains,
// before anything touches the network. Pure and client-safe.

export type QueryKind = "height" | "hash" | "address" | "unknown";

export interface Classified {
  kind: QueryKind;
  /** Trimmed query, as it should be sent to a chain. */
  query: string;
  /** Chains on which this query could exist. */
  chains: ChainId[];
}

const EVM_ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const EVM_HASH = /^0x[0-9a-fA-F]{64}$/;
const BARE_HASH = /^[0-9a-fA-F]{64}$/;
// Block heights only: anything longer is not a height on any of the chains.
const HEIGHT = /^(?:0|[1-9][0-9]{0,8})$/;

export const MAX_QUERY_LENGTH = 128;

export function classifyQuery(input: string): Classified {
  const query = input.trim();
  if (!query || query.length > MAX_QUERY_LENGTH) return { kind: "unknown", query, chains: [] };

  // Heights exist on every chain. "1,234,567" and "#1234567" are accepted.
  const digits = query.replace(/^#/, "").replace(/[,_ ]/g, "");
  if (HEIGHT.test(digits)) return { kind: "height", query: digits, chains: [...CHAIN_IDS] };

  // 0x-prefixed identifiers are unambiguously EVM.
  if (EVM_ADDRESS.test(query)) return { kind: "address", query, chains: ["zcu"] };
  if (EVM_HASH.test(query)) return { kind: "hash", query, chains: ["zcu"] };

  // A bare 64-hex hash could be a block or transaction on any chain.
  if (BARE_HASH.test(query)) {
    return { kind: "hash", query: query.toLowerCase(), chains: [...CHAIN_IDS] };
  }

  // The indexers accept any string as an address, so the address format is
  // what decides which chain an address belongs to.
  const chains = UTXO_CHAIN_IDS.filter((id) =>
    UTXO_CHAINS[id].addressPatterns.some((pattern) => pattern.test(query)),
  );
  if (chains.length) return { kind: "address", query, chains };

  return { kind: "unknown", query, chains: [] };
}

export type HitType = "block" | "tx" | "address";

export interface SearchHit {
  chain: ChainId;
  type: HitType;
  /** Block hash, transaction id or address to link to. */
  id: string;
  height?: number;
  /** Unix seconds, when known. */
  time?: number;
}

export interface SearchResult {
  query: string;
  kind: QueryKind;
  hits: SearchHit[];
  /** Chains that could not be checked, so "not found" there is not proven. */
  unavailable: ChainId[];
}

/** Path of the page for a hit. */
export function hitPath(hit: SearchHit): string {
  return `/${hit.chain}/${hit.type}/${hit.id}`;
}

/**
 * Where a search should land without asking: the only hit, or the hit on the
 * chain the visitor searched from. Otherwise null and the visitor chooses.
 */
export function directHit(result: SearchResult, preferred?: ChainId | null): SearchHit | null {
  if (result.hits.length === 1 && result.unavailable.length === 0) return result.hits[0];
  if (preferred) {
    const mine = result.hits.filter((hit) => hit.chain === preferred);
    if (mine.length === 1) return mine[0];
  }
  return result.hits.length === 1 ? result.hits[0] : null;
}

/** Short human description of what a query looks like, for the live hint. */
export function describeQuery(c: Classified, names: Record<ChainId, string>): string | null {
  switch (c.kind) {
    case "height":
      return `Block height ${Number(c.query).toLocaleString("en-US")} on every chain`;
    case "hash":
      return c.chains.length === 1
        ? `${names[c.chains[0]]} block or transaction hash`
        : "Block or transaction hash: all chains will be checked";
    case "address":
      return `${c.chains.map((id) => names[id]).join(" or ")} address`;
    default:
      return null;
  }
}
