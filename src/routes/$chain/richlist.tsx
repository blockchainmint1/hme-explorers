import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { formatCoin } from "@/lib/format";
import { richlistQO } from "@/lib/utxo/queries";
import { useUtxoChain, utxoChain } from "@/lib/use-chain";
import { useState, useMemo } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";

export const Route = createFileRoute("/$chain/richlist")({
  head: ({ params }) => {
    const c = utxoChain(params.chain);
    return {
      meta: [
        { title: `Richlist — ${c.ticker} Explorer` },
        {
          name: "description",
          content: `The 500 richest ${c.name} (${c.ticker}) addresses by balance, and how supply is distributed.`,
        },
      ],
    };
  },
  loader: ({ params, context: { queryClient } }) => {
    const c = utxoChain(params.chain).id;
    void queryClient.ensureQueryData(richlistQO(c)).catch(() => {});
  },
  component: RichlistPage,
});

const PAGE_SIZE = 100;
const SLICE_COLORS = ["#F43F5E", "#FBBF24", "#2DD4BF"];

function RichlistPage() {
  const c = useUtxoChain();
  const chain = c.id;
  const { data } = useSuspenseQuery(richlistQO(chain));
  const [page, setPage] = useState(0);

  const distribution = useMemo(() => {
    if (!data.supplySats || data.entries.length === 0) return null;
    const sumRange = (start: number, end: number) =>
      data.entries.slice(start, end).reduce((acc, e) => acc + e.balance, 0);
    const top100 = sumRange(0, 100);
    const next400 = sumRange(100, 500);
    const rest = Math.max(0, data.supplySats - top100 - next400);
    const pct = (n: number) => (n / data.supplySats) * 100;
    return [
      { name: "Top 100", value: top100, percent: pct(top100) },
      { name: "Next 400", value: next400, percent: pct(next400) },
      { name: "Everyone else", value: rest, percent: pct(rest) },
    ];
  }, [data]);

  const totalPages = Math.max(1, Math.ceil(data.entries.length / PAGE_SIZE));
  const pageEntries = data.entries.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 space-y-8">
      <div className="space-y-2">
        <span className="label-eyebrow">Top 500</span>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">Richlist</h1>
        <p className="text-muted-foreground text-sm max-w-xl">
          The richest {c.name} addresses ranked by confirmed on-chain balance.
        </p>
      </div>

      {data.entries.length === 0 ? (
        <ComingSoon />
      ) : (
        <>
          {distribution && <DistributionChart slices={distribution} />}
          <div className="border border-border bg-card overflow-hidden">
            <div className="grid grid-cols-12 gap-2 px-4 py-2 text-xs text-muted-foreground border-b border-border bg-secondary/40">
              <div className="col-span-1 text-center">#</div>
              <div className="col-span-6">Address</div>
              <div className="col-span-3 text-right">Balance</div>
              <div className="col-span-2 text-right">Supply %</div>
            </div>
            {pageEntries.map((e) => (
              <div
                key={e.address}
                className="grid grid-cols-12 gap-2 px-4 py-2.5 text-sm border-b border-border last:border-b-0 hover:bg-secondary/30"
              >
                <div className="col-span-1 text-center font-mono text-muted-foreground">
                  {e.rank}
                </div>
                <div className="col-span-6 truncate font-mono">
                  <Link
                    to="/$chain/address/$address"
                    params={{ chain, address: e.address }}
                    className="text-primary hover:underline"
                  >
                    {e.address}
                  </Link>
                </div>
                <div className="col-span-3 text-right font-mono">
                  {formatCoin(e.balance, c.ticker)}
                </div>
                <div className="col-span-2 text-right font-mono text-muted-foreground">
                  {e.percent.toFixed(4)}%
                </div>
              </div>
            ))}
          </div>
          <Pagination page={page} totalPages={totalPages} onChange={setPage} />
        </>
      )}
    </div>
  );
}

function DistributionChart({
  slices,
}: {
  slices: { name: string; value: number; percent: number }[];
}) {
  const c = useUtxoChain();
  return (
    <div className="border border-border bg-card p-6">
      <div className="flex flex-col md:flex-row items-center gap-6">
        <div className="w-full md:w-64 h-64 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={slices}
                dataKey="value"
                nameKey="name"
                innerRadius={60}
                outerRadius={100}
                stroke="var(--background)"
                strokeWidth={2}
              >
                {slices.map((_, i) => (
                  <Cell key={i} fill={SLICE_COLORS[i % SLICE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  background: "var(--popover)",
                  border: "1px solid var(--border)",
                  fontSize: 12,
                }}
                formatter={(
                  _v: number,
                  _n: string,
                  item: { payload?: { percent: number; value: number; name: string } },
                ) =>
                  item.payload
                    ? [
                        `${item.payload.percent.toFixed(2)}% (${formatCoin(item.payload.value, c.ticker)})`,
                        item.payload.name,
                      ]
                    : ["", ""]
                }
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="flex-1 space-y-3 w-full">
          <h2 className="text-sm font-semibold tracking-tight">Supply distribution</h2>
          <p className="text-xs text-muted-foreground">
            Share of total circulating supply held by ranked address buckets.
          </p>
          <ul className="space-y-2 pt-2">
            {slices.map((s, i) => (
              <li key={s.name} className="flex items-center gap-3 text-sm">
                <span
                  className="inline-block h-3 w-3 rounded-sm shrink-0"
                  style={{ background: SLICE_COLORS[i % SLICE_COLORS.length] }}
                />
                <span className="flex-1">{s.name}</span>
                <span className="font-mono tabular-nums">{s.percent.toFixed(2)}%</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (p: number) => void;
}) {
  return (
    <div className="flex items-center justify-between text-sm">
      <div className="text-muted-foreground">
        Ranks {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, totalPages * PAGE_SIZE)}
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={() => onChange(Math.max(0, page - 1))}
          disabled={page === 0}
          className="px-3 py-1.5 border border-border hover:bg-secondary/40 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Prev
        </button>
        {Array.from({ length: totalPages }).map((_, i) => (
          <button
            key={i}
            onClick={() => onChange(i)}
            className={`px-3 py-1.5 border border-border font-mono ${
              i === page ? "bg-primary text-primary-foreground" : "hover:bg-secondary/40"
            }`}
          >
            {i + 1}
          </button>
        ))}
        <button
          onClick={() => onChange(Math.min(totalPages - 1, page + 1))}
          disabled={page >= totalPages - 1}
          className="px-3 py-1.5 border border-border hover:bg-secondary/40 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Next
        </button>
      </div>
    </div>
  );
}

function ComingSoon() {
  return (
    <div className="border border-border bg-card p-10 text-center space-y-4">
      <div className="text-5xl">🏗️</div>
      <h2 className="text-xl font-semibold tracking-tight">Richlist indexing in progress</h2>
      <p className="text-muted-foreground text-sm max-w-md mx-auto">
        Building a top-100 address index requires scanning the full UTXO set. This page will
        auto-populate once the upstream richlist data source is available.
      </p>
      <p className="text-xs text-muted-foreground/60 font-mono">
        The richlist is temporarily unavailable. Please check back shortly.
      </p>
    </div>
  );
}
