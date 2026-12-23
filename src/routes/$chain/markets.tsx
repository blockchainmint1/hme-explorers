import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, useQuery } from "@tanstack/react-query";
import { marketSourceLabel } from "@/lib/utxo/market.functions";
import { marketQO, priceHistoryQO, supplyQO, tickersQO } from "@/lib/utxo/queries";
import { useUtxoChain, utxoChain } from "@/lib/use-chain";
import { formatUsd } from "@/lib/format";
import { StatTile } from "@/components/StatTile";
import { SparkChart } from "@/components/SparkChart";

export const Route = createFileRoute("/$chain/markets")({
  head: ({ params }) => {
    const c = utxoChain(params.chain);
    return {
      meta: [
        { title: `${c.ticker} Markets — Price, Volume & Exchanges` },
        {
          name: "description",
          content: `Live ${c.name} price, market cap, 24h volume, 30-day history, and where to trade ${c.ticker}.`,
        },
        { property: "og:title", content: `${c.name} Markets` },
      ],
    };
  },
  loader: ({ params, context: { queryClient } }) => {
    const c = utxoChain(params.chain).id;
    void queryClient.ensureQueryData(marketQO(c)).catch(() => {});
    void queryClient.ensureQueryData(priceHistoryQO(c)).catch(() => {});
    void queryClient.ensureQueryData(tickersQO(c)).catch(() => {});
    void queryClient.ensureQueryData(supplyQO(c)).catch(() => {});
  },
  component: MarketsPage,
});

function MarketsPage() {
  const c = useUtxoChain();
  const chain = c.id;
  const market = useSuspenseQuery(marketQO(chain)).data;
  const history = useQuery(priceHistoryQO(chain)).data;
  const tickers = useQuery(tickersQO(chain)).data;
  const onChainSupply = useQuery(supplyQO(chain)).data;
  const circulating = onChainSupply ?? 0;
  const marketCap =
    onChainSupply && market.priceUsd ? onChainSupply * market.priceUsd : market.marketCapUsd;

  const priceData = (history?.points ?? []).map((p) => ({ x: p.t, y: p.p }));
  const volData = (history?.points ?? [])
    .filter((p) => p.v != null)
    .map((p) => ({ x: p.t, y: p.v! }));

  const change = market.priceChange24h;
  const changeColor = change >= 0 ? "text-up" : "text-destructive";
  const changeSign = change >= 0 ? "+" : "";
  const source = marketSourceLabel(market.source);

  // No provider answered: say so rather than render a wall of zeros.
  if (!market.priceUsd) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 space-y-4">
        <span className="label-eyebrow">Markets</span>
        <h1 className="text-3xl font-semibold tracking-tight">{c.name} markets</h1>
        <div className="border border-border bg-card p-6 space-y-2">
          <p className="text-sm">Market data is unavailable right now.</p>
          <p className="text-xs text-muted-foreground">
            The price feed did not answer. Chain data is unaffected. Try again in a minute.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 space-y-10">
      <div className="space-y-2">
        <div className="flex items-baseline justify-between flex-wrap gap-2">
          <div>
            <span className="label-eyebrow">Markets</span>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">{c.name} markets</h1>
          </div>
          <span className="text-[10px] tracking-widest text-muted-foreground/70 font-mono uppercase">
            {source}
            {market.rank ? ` · rank #${market.rank}` : ""}
          </span>
        </div>
        <p className="text-sm text-muted-foreground max-w-2xl">
          Live price, volume, and where {c.ticker} changes hands.
        </p>
      </div>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile
          label="Price (USD)"
          value={formatUsd(market.priceUsd)}
          sub={
            <span className={changeColor}>
              {changeSign}
              {change.toFixed(2)}% 24h
            </span>
          }
        />
        <StatTile label="Market cap" value={formatUsd(marketCap, { compact: true })} />
        <StatTile
          label="24h volume"
          value={market.volume24hUsd ? formatUsd(market.volume24hUsd, { compact: true }) : "—"}
        />
        <StatTile
          label="Circulating"
          value={
            onChainSupply == null ? "—" : `${Math.round(circulating).toLocaleString()} ${c.ticker}`
          }
          sub={
            market.maxSupply ? `of ${Math.round(market.maxSupply).toLocaleString()} max` : undefined
          }
        />
      </section>

      <section className="grid gap-3 md:grid-cols-2">
        <div className="border border-border bg-card p-4 space-y-3">
          <span className="label-eyebrow">Price · 30d</span>
          <SparkChart
            data={priceData}
            color="var(--primary)"
            formatY={(v) => formatUsd(v)}
            formatX={(t) =>
              new Date(t * 1000).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
              })
            }
          />
        </div>
        <div className="border border-border bg-card p-4 space-y-3">
          <span className="label-eyebrow">Volume · 30d</span>
          <SparkChart
            data={volData}
            color="var(--primary)"
            formatY={(v) => formatUsd(v, { compact: true })}
            formatX={(t) =>
              new Date(t * 1000).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
              })
            }
          />
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between flex-wrap gap-2">
          <h2 className="label-eyebrow">Where to trade</h2>
          {tickers && tickers.source !== "none" && (
            <span className="text-[10px] tracking-widest text-muted-foreground/70 font-mono uppercase">
              live · {marketSourceLabel(tickers.source)}
            </span>
          )}
        </div>
        <TickerTable tickers={tickers?.tickers ?? []} />
        <p className="text-xs text-muted-foreground">
          Listing is sourced from public market aggregators — always confirm the exchange and pair
          before sending funds. Want your exchange listed? Ping us at{" "}
          <a
            href={c.site.url}
            target="_blank"
            rel="noreferrer"
            className="text-primary hover:underline"
          >
            {c.site.label}
          </a>
          .
        </p>
      </section>
    </div>
  );
}

function TickerTable({
  tickers,
}: {
  tickers: {
    exchange: string;
    exchangeUrl?: string;
    pair: string;
    priceUsd: number | null;
    volume24hUsd: number | null;
    tradeUrl?: string;
  }[];
}) {
  if (!tickers.length) {
    return (
      <div className="border border-border bg-card p-6 text-sm text-muted-foreground text-center">
        No live tickers available right now.
      </div>
    );
  }
  return (
    <div className="border border-border bg-card overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-xs text-muted-foreground bg-secondary/40">
          <tr>
            <th className="text-left px-4 py-2 font-normal">Exchange</th>
            <th className="text-left px-4 py-2 font-normal">Pair</th>
            <th className="text-right px-4 py-2 font-normal">Price</th>
            <th className="text-right px-4 py-2 font-normal">24h vol</th>
            <th className="text-right px-4 py-2 font-normal">Trade</th>
          </tr>
        </thead>
        <tbody>
          {tickers.map((t, i) => (
            <tr
              key={`${t.exchange}-${t.pair}-${i}`}
              className="border-t border-border hover:bg-secondary/30"
            >
              <td className="px-4 py-2">
                {t.exchangeUrl ? (
                  <a
                    href={t.exchangeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-primary"
                  >
                    {t.exchange}
                  </a>
                ) : (
                  t.exchange
                )}
              </td>
              <td className="px-4 py-2 font-mono text-xs">{t.pair}</td>
              <td className="px-4 py-2 text-right font-mono">
                {t.priceUsd != null ? formatUsd(t.priceUsd) : "—"}
              </td>
              <td className="px-4 py-2 text-right font-mono text-muted-foreground">
                {t.volume24hUsd != null ? formatUsd(t.volume24hUsd, { compact: true }) : "—"}
              </td>
              <td className="px-4 py-2 text-right">
                {t.tradeUrl ? (
                  <a
                    href={t.tradeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-primary hover:underline text-xs"
                  >
                    trade ↗
                  </a>
                ) : (
                  <span className="text-muted-foreground text-xs">—</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
