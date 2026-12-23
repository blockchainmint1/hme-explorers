import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { FeedError, ResourceNotFound } from "@/components/RouteFeedback";
import { HashLink } from "@/components/HashLink";
import { StatTile } from "@/components/StatTile";
import {
  blocksQO,
  averageBlockTime,
  formatDuration,
  formatDifficulty,
  minerName,
} from "@/lib/zcu/api";

export const Route = createFileRoute("/zcu/network")({
  head: () => ({
    meta: [
      { title: "ZCU Network — Miners & Chain Health" },
      {
        name: "description",
        content: "Zero Chill Units chain cadence, difficulty, miners, and merge-mining signals.",
      },
      { property: "og:title", content: "Zero Chill Units Network" },
      { property: "og:description", content: "Live ZCU miner distribution and protocol health." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(blocksQO),
  errorComponent: FeedError,
  notFoundComponent: ResourceNotFound,
  component: NetworkPage,
});
function NetworkPage() {
  const blocks = useSuspenseQuery(blocksQO).data;
  const latest = blocks[0];
  const cadence = averageBlockTime(blocks);
  const minerMap = new Map<string, { address: string; name: string; count: number }>();
  for (const block of blocks) {
    const key = block.miner.toLowerCase();
    const current = minerMap.get(key) ?? {
      address: block.miner,
      name: minerName(block.extraData) ?? "Unlabeled miner",
      count: 0,
    };
    current.count += 1;
    minerMap.set(key, current);
  }
  const miners = [...minerMap.values()].sort((a, b) => b.count - a.count);
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10">
      <header>
        <span className="label-eyebrow">Network telemetry</span>
        <h1 className="text-4xl font-extrabold uppercase italic">Miners & chain health</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Recent producer concentration and merge-mining signals derived directly from ZCU blocks.
        </p>
      </header>
      <div className="grid gap-3 sm:grid-cols-4">
        <StatTile label="Chain height" value={latest?.number.toLocaleString() ?? "—"} />
        <StatTile label="Block cadence" value={cadence ? formatDuration(cadence) : "—"} />
        <StatTile label="Difficulty" value={latest ? formatDifficulty(latest.difficulty) : "—"} />
        <StatTile
          label="Recent miners"
          value={miners.length.toLocaleString()}
          sub={`last ${blocks.length} units`}
        />
      </div>
      <section className="space-y-3">
        <h2 className="label-eyebrow">Recent miner distribution</h2>
        <div className="space-y-px border border-border bg-border">
          {miners.map((miner) => (
            <div
              key={miner.address}
              className="grid grid-cols-12 items-center gap-3 bg-card px-4 py-3 text-sm"
            >
              <div className="col-span-5 min-w-0">
                <div className="break-words font-semibold">{miner.name}</div>
                <HashLink hash={miner.address} kind="address" head={8} tail={6} />
              </div>
              <div className="col-span-5">
                <div className="h-2 overflow-hidden bg-secondary">
                  <div
                    className="h-full bg-primary"
                    style={{ width: `${(miner.count / blocks.length) * 100}%` }}
                  />
                </div>
              </div>
              <div className="col-span-2 text-right font-mono text-xs">{miner.count} units</div>
            </div>
          ))}
        </div>
      </section>
      <section className="border border-border bg-card p-6">
        <h2 className="label-eyebrow">Peer geography</h2>
        <p className="mt-3 text-sm text-muted-foreground">
          The public ZCU backend does not currently expose peer IPs or geography. This panel will
          activate when a privacy-safe peer summary endpoint is available.
        </p>
      </section>
    </div>
  );
}
