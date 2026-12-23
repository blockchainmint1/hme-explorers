import { createServerFn } from "@tanstack/react-start";
import { assertUtxoChain, type UtxoChainId } from "../chains";

// Market data for the UTXO chains. Each chain has its own provider module
// (see market-txc.server.ts and market-isk.server.ts); results are cached per
// chain so paid or rate-limited upstreams are protected from visitor traffic.

export type MarketSource = "bitmart" | "iskandercoin" | "coinmarketcap" | "coingecko" | "none";

export interface MarketData {
  priceUsd: number;
  marketCapUsd: number;
  circulatingSupply: number;
  totalSupply: number | null;
  maxSupply: number | null;
  priceChange24h: number;
  priceChange7d: number | null;
  volume24hUsd: number;
  high24h: number | null;
  low24h: number | null;
  rank: number | null;
  lastUpdated: string;
  source: MarketSource;
}

export interface PricePoint {
  t: number; // unix seconds
  p: number; // usd price
  v?: number; // usd volume
}

export interface PriceHistory {
  points: PricePoint[];
  source: string;
}

export interface Ticker {
  exchange: string;
  exchangeUrl?: string;
  pair: string; // e.g. "TXC/USDT"
  priceUsd: number | null;
  volume24hUsd: number | null;
  tradeUrl?: string;
  lastTraded?: string;
}

export interface Tickers {
  tickers: Ticker[];
  source: "coingecko" | "bitmart" | "none";
}

const EMPTY: MarketData = {
  priceUsd: 0,
  marketCapUsd: 0,
  circulatingSupply: 0,
  totalSupply: null,
  maxSupply: null,
  priceChange24h: 0,
  priceChange7d: null,
  volume24hUsd: 0,
  high24h: null,
  low24h: null,
  rank: null,
  lastUpdated: "",
  source: "none",
};

const provider = (chain: UtxoChainId) =>
  chain === "isk" ? import("./market-isk.server") : import("./market-txc.server");

const chainOnly = (input: { chain: string }) => ({ chain: assertUtxoChain(input?.chain) });

export const getMarketData = createServerFn({ method: "GET" })
  .inputValidator(chainOnly)
  .handler(async ({ data: { chain } }): Promise<MarketData> => {
    const { cached } = await import("../cache.server");
    return cached(`${chain}:market`, 120_000, async () =>
      (await provider(chain)).loadMarketData(),
    ).catch(() => EMPTY);
  });

export const getPriceHistory = createServerFn({ method: "GET" })
  .inputValidator(chainOnly)
  .handler(async ({ data: { chain } }): Promise<PriceHistory> => {
    const { cached } = await import("../cache.server");
    return cached(`${chain}:price-history`, 30 * 60_000, async () =>
      (await provider(chain)).loadPriceHistory(),
    ).catch(() => ({ points: [], source: "none" }));
  });

export const getMarketTickers = createServerFn({ method: "GET" })
  .inputValidator(chainOnly)
  .handler(async ({ data: { chain } }): Promise<Tickers> => {
    const { cached } = await import("../cache.server");
    return cached(`${chain}:tickers`, 10 * 60_000, async () =>
      (await provider(chain)).loadTickers(),
    ).catch(() => ({ tickers: [], source: "none" as const }));
  });

export function marketSourceLabel(source: string | undefined): string {
  switch (source) {
    case "bitmart":
      return "via BitMart";
    case "iskandercoin":
      return "via ISK API";
    case "coinmarketcap":
      return "via CoinMarketCap";
    case "coingecko":
      return "via CoinGecko";
    default:
      return "no source";
  }
}
