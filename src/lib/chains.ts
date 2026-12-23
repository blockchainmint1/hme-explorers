// The single registry of chains this explorer serves. Everything that differs
// between chains (names, upstream hosts, links, capabilities) lives here so
// pages, proxies, search and docs never drift apart. Client-safe: no secrets.

export type ChainId = "txc" | "isk" | "zcu";
export type UtxoChainId = "txc" | "isk";
export type ChainFamily = "utxo" | "evm";

export interface ChainLink {
  label: string;
  url: string;
}

export interface ChainMeta {
  id: ChainId;
  family: ChainFamily;
  /** Full network name, e.g. "TEXITcoin". */
  name: string;
  ticker: string;
  /** One line shown under the name on the hub and in footers. */
  tagline: string;
  /** Short technical descriptor for badges. */
  descriptor: string;
  /** Public data source (no trailing slash). */
  upstream: string;
  /** Project home page. */
  site: ChainLink;
  /** Extra outbound links shown in the footer. */
  links: ChainLink[];
  /** Hostnames of the old single-chain explorers that now point here. */
  legacyHosts: string[];
  /** Sections available under /<chain>/<section>, in nav order. */
  nav: { section: string; label: string }[];
}

export interface UtxoChainMeta extends ChainMeta {
  id: UtxoChainId;
  family: "utxo";
  /** Wallet configuration file name, for addnode instructions. */
  confFile: string;
  /** Target seconds per block. */
  blockTimeSec: number;
  /** Hard cap answered by the legacy /api/getmaxmoney endpoint. */
  legacyMaxMoney: string;
  /** Fallback max supply for market pages when the provider has none. */
  maxSupply: number | null;
  /** Address shapes that unambiguously belong to this chain. */
  addressPatterns: RegExp[];
  /** Omni Layer token directory is indexed for this chain. */
  tokens: boolean;
  /** Where hashrate history comes from. */
  hashrateSource: "node" | "indexer";
  /** Where market data comes from. */
  marketSource: "coinmarketcap" | "bitmart";
  /** Whether the chain has its own manifesto page. */
  manifesto: boolean;
  /** Real on-chain values so every API docs link opens a working example. */
  examples: { block: string; tx: string; address: string };
}

export interface EvmChainMeta extends ChainMeta {
  id: "zcu";
  family: "evm";
}

const UTXO_NAV = [
  { section: "mempool", label: "Mempool" },
  { section: "movement", label: "Movement" },
  { section: "network", label: "Network" },
  { section: "richlist", label: "Richlist" },
];

const BASE58 = "[1-9A-HJ-NP-Za-km-z]";

export const TXC: UtxoChainMeta = {
  id: "txc",
  family: "utxo",
  name: "TEXITcoin",
  ticker: "TXC",
  tagline: "Honest money, mined in Texas.",
  descriptor: "Layer 1 · Scrypt proof of work",
  upstream: "https://api.mempool.texitcoin.org",
  site: { label: "texitcoin.org", url: "https://texitcoin.org" },
  links: [{ label: "Build on TXC", url: "https://texitcoin.org/build" }],
  legacyHosts: ["explorer.texitcoin.org"],
  nav: [
    ...UTXO_NAV,
    { section: "tokens", label: "Tokens" },
    { section: "markets", label: "Markets" },
    { section: "api", label: "API" },
  ],
  confFile: "texitcoin.conf",
  blockTimeSec: 180,
  legacyMaxMoney: "2000000000",
  maxSupply: null,
  addressPatterns: [new RegExp(`^T${BASE58}{25,34}$`), /^txc1[02-9ac-hj-np-z]{11,87}$/i],
  tokens: true,
  hashrateSource: "node",
  marketSource: "coinmarketcap",
  manifesto: false,
  examples: {
    block: "8232ffe23efaa768d06468c9ee23443c6bb97d999c6ef854033af4dbe22b203d",
    tx: "94c18508dee8aafa3666bab778f276e84ea9542945f91de68c39eeceb636f4e8",
    address: "TcL9W7pfcMsJ8D9NHotmFTjG5QRDVtmXtF",
  },
};

export const ISK: UtxoChainMeta = {
  id: "isk",
  family: "utxo",
  name: "Iskander Coin",
  ticker: "ISK",
  tagline: "Honest money, mined by individuals.",
  descriptor: "Sister chain · Scrypt proof of work",
  upstream: "https://api.mempool.iskandercoin.com",
  site: { label: "iskandercoin.com", url: "https://iskandercoin.com" },
  links: [
    { label: "Build on ISK", url: "https://iskandercoin.com/build" },
    { label: "Omni L2 docs", url: "https://cryptopop.asia/api" },
  ],
  legacyHosts: ["explorer.iskandercoin.com", "explorer2.iskandercoin.com"],
  nav: [...UTXO_NAV, { section: "markets", label: "Markets" }, { section: "api", label: "API" }],
  confFile: "iskandercoin.conf",
  blockTimeSec: 180,
  legacyMaxMoney: "2000000000",
  maxSupply: 50_000_000,
  addressPatterns: [new RegExp(`^K${BASE58}{25,34}$`), /^isk1[02-9ac-hj-np-z]{11,87}$/i],
  tokens: false,
  hashrateSource: "indexer",
  marketSource: "bitmart",
  manifesto: true,
  examples: {
    block: "a9be6cd932fb1d4340a5bdde281c5d5b886beb271fd51fa0db0b75a9be2d19dc",
    tx: "4a847b9d970bb2a2042e4ba791ba2527f9f2fb9b8b5c10de45e5cc6957d610f3",
    address: "KSLLgEJoQwyPedMKQYHmFVhoE1Q4NZWfuq",
  },
};

export const ZCU: EvmChainMeta = {
  id: "zcu",
  family: "evm",
  name: "Zero Chill Units",
  ticker: "ZCU",
  tagline: "Proof of Play, settled on chain.",
  descriptor: "EVM · merged-mined proof of work",
  upstream: "https://mempool.zerochill.com",
  site: { label: "zerochill.com", url: "https://zerochill.com" },
  links: [{ label: "Build on ZCU", url: "https://zerochill.com/build" }],
  legacyHosts: ["explorer.zerochill.com"],
  nav: [
    { section: "mempool", label: "Mempool" },
    { section: "movement", label: "Movement" },
    { section: "network", label: "Network" },
    { section: "richlist", label: "Richlist" },
    { section: "markets", label: "Markets" },
    { section: "api", label: "API" },
  ],
};

export const CHAINS: Record<ChainId, ChainMeta> = { txc: TXC, isk: ISK, zcu: ZCU };
export const UTXO_CHAINS: Record<UtxoChainId, UtxoChainMeta> = { txc: TXC, isk: ISK };
export const CHAIN_IDS: ChainId[] = ["txc", "isk", "zcu"];
export const UTXO_CHAIN_IDS: UtxoChainId[] = ["txc", "isk"];

export function isChainId(value: unknown): value is ChainId {
  return value === "txc" || value === "isk" || value === "zcu";
}

export function isUtxoChainId(value: unknown): value is UtxoChainId {
  return value === "txc" || value === "isk";
}

/** Validate untrusted input (route params, server-function data) as a UTXO chain. */
export function assertUtxoChain(value: unknown): UtxoChainId {
  if (!isUtxoChainId(value)) throw new Error("Unknown chain");
  return value;
}

/** The chain a path belongs to, from its first segment. */
export function chainFromPath(pathname: string): ChainId | null {
  const first = pathname.split("/")[1]?.toLowerCase();
  return isChainId(first) ? first : null;
}

/** The section of a chain path ("/txc/mempool" → "mempool"), if any. */
export function sectionFromPath(pathname: string): string | null {
  return pathname.split("/")[2] || null;
}

/** Public home of the merged explorer. Legacy hosts redirect here. */
export const CANONICAL_ORIGIN = "https://explorer.honest.money";
