import { createFileRoute } from "@tanstack/react-router";
import { Activity, CandlestickChart, CircleDollarSign, Radio } from "lucide-react";

export const Route = createFileRoute("/zcu/markets")({
  head: () => ({
    meta: [
      { title: "ZCU Markets — DEX Intelligence" },
      {
        name: "description",
        content: "DEX-sourced Zero Chill Units price, liquidity, volume, and trading venues.",
      },
      { property: "og:title", content: "ZCU Markets" },
      {
        property: "og:description",
        content: "DEX-native market intelligence for Zero Chill Units.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MarketsPage,
});
function MarketsPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10">
      <header>
        <span className="label-eyebrow">DEX intelligence</span>
        <h1 className="text-4xl font-extrabold uppercase italic">ZCU markets</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Market data will come directly from decentralized liquidity—not centralized listing
          aggregators.
        </p>
      </header>
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Placeholder icon={CircleDollarSign} label="ZCU price" />
        <Placeholder icon={Activity} label="24h volume" />
        <Placeholder icon={CandlestickChart} label="Liquidity" />
        <Placeholder icon={Radio} label="Active pairs" />
      </section>
      <section className="border border-primary/30 bg-primary/5 p-8">
        <div className="font-mono text-xs font-bold uppercase text-primary">
          DEX feed not connected
        </div>
        <h2 className="mt-2 text-2xl font-bold uppercase">Waiting for pair coordinates</h2>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Supply the DEX API endpoint and ZCU pool or token contract identifier to activate live
          price, history, volume, liquidity, and trading links. No placeholder prices are shown.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="label-eyebrow">Where to trade</h2>
        <div className="border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          Trading venues will appear here when the DEX feed is connected.
        </div>
      </section>
    </div>
  );
}
function Placeholder({ icon: Icon, label }: { icon: typeof Activity; label: string }) {
  return (
    <div className="border border-border bg-card p-4">
      <Icon className="mb-3 size-4 text-primary" />
      <div className="label-eyebrow">{label}</div>
      <div className="mt-2 font-mono text-2xl">—</div>
      <div className="mt-1 font-mono text-[10px] uppercase text-muted-foreground">
        DEX feed pending
      </div>
    </div>
  );
}
