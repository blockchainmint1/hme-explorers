import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { FeedError, ResourceNotFound } from "@/components/RouteFeedback";
import { HashLink } from "@/components/HashLink";
import { StatTile } from "@/components/StatTile";
import { mempoolQO, formatZcu, transactionHash } from "@/lib/zcu/api";

export const Route = createFileRoute("/zcu/mempool")({
  head: () => ({
    meta: [
      { title: "ZCU Mempool — Pending Operations" },
      {
        name: "description",
        content: "Live pending and queued Zero Chill Units transactions grouped by gas price.",
      },
      { property: "og:title", content: "ZCU Mempool" },
      {
        property: "og:description",
        content: "Observe pending ZCU operations and gas-price buckets.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(mempoolQO),
  errorComponent: FeedError,
  notFoundComponent: ResourceNotFound,
  component: MempoolPage,
});
function MempoolPage() {
  const data = useSuspenseQuery(mempoolQO).data;
  const maxCount = Math.max(1, ...data.buckets.map((bucket) => bucket.count));
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10">
      <header>
        <span className="label-eyebrow">Live queue</span>
        <h1 className="text-4xl font-extrabold uppercase italic">Pending operations</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Transactions waiting in the ZCU execution queue.
        </p>
      </header>
      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile label="Pending" value={data.pending.toLocaleString()} />
        <StatTile label="Queued" value={data.queued.toLocaleString()} />
        <StatTile label="Observed operations" value={data.txs.length.toLocaleString()} />
      </div>
      <section className="space-y-3">
        <h2 className="label-eyebrow">Gas-price distribution</h2>
        <div className="grid h-56 grid-cols-6 items-end gap-2 border border-border bg-card p-5">
          {data.buckets.map((bucket) => (
            <div
              key={`${bucket.minGwei}-${bucket.maxGwei}`}
              className="flex h-full flex-col justify-end gap-2"
            >
              <div
                className="w-full bg-primary/70 transition-colors hover:bg-primary"
                style={{ height: `${(bucket.count / maxCount) * 100}%` }}
                title={`${bucket.count} operations`}
              />
              <div className="text-center font-mono text-[9px] text-muted-foreground">
                {bucket.minGwei}–{bucket.maxGwei ?? "∞"}
                <br />
                Gwei
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="space-y-3">
        <h2 className="label-eyebrow">Pending feed</h2>
        <div className="divide-y divide-border border border-border bg-card">
          {data.txs.length ? (
            data.txs.map((tx, index) => {
              const hash = transactionHash(tx);
              return (
                <div key={hash || index} className="flex flex-wrap justify-between gap-2 px-4 py-3">
                  {hash ? (
                    <HashLink hash={hash} kind="tx" />
                  ) : (
                    <span className="font-mono text-xs">Pending operation</span>
                  )}
                  <span className="font-mono text-xs text-muted-foreground">
                    {formatZcu(tx.value)}
                  </span>
                </div>
              );
            })
          ) : (
            <div className="p-8 text-center">
              <div className="text-sm font-semibold text-primary">Queue clear</div>
              <p className="mt-1 text-xs text-muted-foreground">
                No pending transactions are currently reported.
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
