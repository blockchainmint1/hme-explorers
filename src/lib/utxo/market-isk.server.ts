/* eslint-disable @typescript-eslint/no-explicit-any -- market provider payloads are untyped JSON, read defensively */
import { ISK } from "../chains";
import type { MarketData, PriceHistory, PricePoint, Tickers } from "./market.functions";

// Iskander Coin market data: BitMart spot ticker and candles, with supply and
// a backup price from the ISK indexer.

const ISK_API = `${ISK.upstream}/api/v1`;
const BITMART = "https://api-cloud.bitmart.com/spot/quotation/v3";
const BITMART_SYMBOL_ENC = encodeURIComponent("ISK$_USDT");
const BITMART_TRADE_URL = `https://www.bitmart.com/trade/en-US?symbol=${BITMART_SYMBOL_ENC}`;

async function getJson(url: string): Promise<any | null> {
  try {
    const res = await fetch(url, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    console.error("fetch failed", url, err);
    return null;
  }
}

interface BitmartTicker {
  last: number;
  volumeQuote: number;
  high24h: number;
  low24h: number;
  fluctuation: number; // fraction, e.g. 0.03066 = +3.066%
  ts: number;
}

async function bitmartTicker(): Promise<BitmartTicker | null> {
  const j = await getJson(`${BITMART}/ticker?symbol=${BITMART_SYMBOL_ENC}`);
  const d = j?.data;
  if (!d) return null;
  const n = (v: unknown) => (v == null ? 0 : Number(v));
  // v3 ticker returns an object; older shapes return the raw array.
  const t: BitmartTicker = Array.isArray(d)
    ? {
        last: n(d[1]),
        volumeQuote: n(d[3]),
        high24h: n(d[5]),
        low24h: n(d[6]),
        fluctuation: n(d[7]),
        ts: n(d[12]),
      }
    : {
        last: n(d.last),
        volumeQuote: n(d.qv_24h),
        high24h: n(d.high_24h),
        low24h: n(d.low_24h),
        fluctuation: n(d.fluctuation),
        ts: n(d.ts),
      };
  return t.last > 0 ? t : null;
}

/** Mempool-compatible price feed served by the ISK API (BitMart-backed). */
async function iskPrice(): Promise<number | null> {
  const j = await getJson(`${ISK_API}/prices`);
  const usd = Number(j?.USD ?? 0);
  return usd > 0 ? usd : null;
}

/** Daily candles from BitMart: [t, open, high, low, close, baseVol, quoteVol] */
async function bitmartHistory(days: number): Promise<PriceHistory | null> {
  const before = Math.floor(Date.now() / 1000);
  const j = await getJson(
    `${BITMART}/klines?symbol=${BITMART_SYMBOL_ENC}&step=1440&before=${before}&limit=${days}`,
  );
  const rows: unknown[][] = j?.data ?? [];
  if (!Array.isArray(rows) || !rows.length) return null;
  const points = rows
    .map((r) => {
      const t = Number(r[0]);
      const close = Number(r[4]);
      const quoteVol = Number(r[6]);
      if (!t || !Number.isFinite(close)) return null;
      const pt: PricePoint = { t, p: close };
      if (Number.isFinite(quoteVol)) pt.v = quoteVol;
      return pt;
    })
    .filter((x): x is PricePoint => x !== null)
    .sort((a, b) => a.t - b.t);
  if (!points.length) return null;
  return { points, source: "bitmart" };
}

export async function loadMarketData(): Promise<MarketData> {
  const { getSupply } = await import("./supply.server");
  const [ticker, supply, apiPrice, history] = await Promise.all([
    bitmartTicker(),
    getSupply("isk"),
    iskPrice(),
    bitmartHistory(8),
  ]);

  const priceUsd = ticker?.last || apiPrice || 0;
  if (!priceUsd) throw new Error("no market source");
  const circulating = supply ?? 0;

  // 7d change from daily candles when we have at least a week of history.
  let change7d: number | null = null;
  const pts = history?.points ?? [];
  if (pts.length >= 2 && pts[0].p > 0) change7d = ((priceUsd - pts[0].p) / pts[0].p) * 100;

  return {
    priceUsd,
    marketCapUsd: circulating * priceUsd,
    circulatingSupply: circulating,
    totalSupply: circulating || null,
    maxSupply: ISK.maxSupply,
    priceChange24h: ticker ? ticker.fluctuation * 100 : 0,
    priceChange7d: change7d,
    volume24hUsd: ticker?.volumeQuote ?? 0,
    high24h: ticker?.high24h ?? null,
    low24h: ticker?.low24h ?? null,
    rank: null,
    lastUpdated: new Date(ticker?.ts ? ticker.ts : Date.now()).toISOString(),
    source: ticker ? "bitmart" : "iskandercoin",
  };
}

export async function loadPriceHistory(): Promise<PriceHistory> {
  const hist = await bitmartHistory(30);
  if (!hist) throw new Error("no price history");
  return hist;
}

export async function loadTickers(): Promise<Tickers> {
  const t = await bitmartTicker();
  if (!t) return { tickers: [], source: "none" };
  return {
    tickers: [
      {
        exchange: "BitMart",
        exchangeUrl: "https://www.bitmart.com",
        pair: "ISK/USDT",
        priceUsd: t.last,
        volume24hUsd: t.volumeQuote,
        tradeUrl: BITMART_TRADE_URL,
        lastTraded: t.ts ? new Date(t.ts).toISOString() : undefined,
      },
    ],
    source: "bitmart",
  };
}
