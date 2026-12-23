import { useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Pie, PieChart, Cell } from "recharts";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FeedError, ResourceNotFound } from "@/components/RouteFeedback";
import { richlistQO, richlistDistribution, formatZcu, type ZcuRichlist } from "@/lib/zcu/api";

export const Route = createFileRoute("/zcu/richlist")({
  head: () => ({
    meta: [
      { title: "ZCU Richlist — Top Accounts" },
      {
        name: "description",
        content: "Top Zero Chill Units accounts by indexed on-chain balance.",
      },
      { property: "og:title", content: "ZCU Richlist" },
      {
        property: "og:description",
        content: "Explore the largest ZCU accounts and indexed supply distribution.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(richlistQO),
  errorComponent: FeedError,
  notFoundComponent: ResourceNotFound,
  component: RichlistPage,
});
function RichlistPage() {
  const { data } = useSuspenseQuery(richlistQO);
  const [requestedPage, setPage] = useState(0);
  const entries = data.entries;
  const totalPages = Math.max(1, Math.ceil(entries.length / 100));
  const page = Math.min(requestedPage, totalPages - 1);
  const shown = entries.slice(page * 100, (page + 1) * 100);
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10">
      <header>
        <span className="label-eyebrow">Account index</span>
        <h1 className="text-4xl font-extrabold uppercase italic">ZCU richlist</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Top accounts and contracts ranked by native ZCU balance.
        </p>
      </header>
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-border pb-4">
        <div>
          <div className="label-eyebrow">Indexed supply</div>
          <div className="mt-1 font-mono text-xl text-primary">
            {formatZcu(data.indexedSupply ?? data.totalSupply, 4)}
          </div>
        </div>
        <span className="font-mono text-xs text-muted-foreground">
          {entries.length} ranked accounts · up to 500 requested
        </span>
      </div>
      <Distribution data={data} />
      {entries.length ? (
        <div className="max-w-full overflow-x-auto border border-border bg-card">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-secondary/50 font-mono text-[10px] uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-2 text-left">Rank</th>
                <th className="px-4 py-2 text-left">Account</th>
                <th className="px-4 py-2 text-right">Balance</th>
                <th className="px-4 py-2 text-right">Indexed share</th>
                <th className="px-4 py-2 text-right">Operations</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((entry, index) => (
                <tr key={entry.address} className="border-t border-border">
                  <td className="px-4 py-3 font-mono">{entry.rank ?? page * 100 + index + 1}</td>
                  <td className="px-4 py-3">
                    <Link
                      to="/zcu/address/$address"
                      params={{ address: entry.address }}
                      className="font-mono text-primary hover:underline"
                    >
                      {entry.address}
                    </Link>
                    {entry.isContract && (
                      <span className="ml-2 font-mono text-[9px] uppercase text-muted-foreground">
                        contract
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-mono">
                    {formatZcu(entry.balance, 4)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-muted-foreground">
                    {entry.percentage != null ? `${entry.percentage.toFixed(2)}%` : "—"}
                  </td>
                  <td className="px-4 py-3 text-right font-mono">
                    {entry.txCount?.toLocaleString() ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="py-8 text-sm text-muted-foreground">
          No ranked accounts were returned by the indexer.
        </p>
      )}
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-xs text-muted-foreground">
          Page {page + 1} / {totalPages}
        </span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
            aria-label="Previous richlist page"
          >
            <ChevronLeft />
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages - 1}
            onClick={() => setPage(page + 1)}
            aria-label="Next richlist page"
          >
            Next
            <ChevronRight />
          </Button>
        </div>
      </div>
    </div>
  );
}
function Distribution({ data }: { data: ZcuRichlist }) {
  const shares = richlistDistribution(data);
  if (!shares)
    return (
      <p className="text-sm text-muted-foreground">
        Supply distribution is unavailable: a consistent indexed supply and balance set is required.
      </p>
    );
  const groups = [
    { name: "Top 100", value: shares.top100, color: "var(--chart-1)", swatch: "bg-chart-1" },
    { name: "Next 400", value: shares.next400, color: "var(--chart-3)", swatch: "bg-chart-3" },
    {
      name: "Other indexed balances",
      value: shares.rest,
      color: "var(--chart-2)",
      swatch: "bg-chart-2",
    },
  ];
  return (
    <section
      className="grid items-center gap-6 border-b border-border pb-6 sm:grid-cols-[240px_1fr]"
      aria-label="Indexed supply distribution"
    >
      <div
        className="mx-auto h-[220px] w-[220px]"
        role="img"
        aria-label={groups.map((g) => `${g.name}: ${g.value.toFixed(2)}%`).join(", ")}
      >
        <PieChart id="zcu-indexed-supply" width={220} height={220}>
          <Pie
            data={groups}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={62}
            outerRadius={96}
            stroke="var(--background)"
            strokeWidth={3}
            isAnimationActive={false}
          >
            {groups.map((g) => (
              <Cell key={g.name} fill={g.color} />
            ))}
          </Pie>
        </PieChart>
      </div>
      <div>
        <h2 className="label-eyebrow">Indexed supply distribution</h2>
        <div className="mt-4 grid gap-5 sm:grid-cols-3">
          {groups.map((g) => (
            <div key={g.name}>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className={`size-2 shrink-0 ${g.swatch}`} />
                {g.name}
              </div>
              <div className="mt-2 font-mono text-2xl font-bold">{g.value.toFixed(2)}%</div>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs text-muted-foreground">
          Based on indexed supply, not an independently verified circulating-supply figure.{" "}
          {data.entries.length < 500
            ? `The backend returned ${data.entries.length} ranked accounts; no additional accounts are invented.`
            : "Balances are grouped by rank."}
        </p>
      </div>
    </section>
  );
}
