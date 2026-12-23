import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Activity, Box, Cpu, Gauge, Radio, Zap } from "lucide-react";
import { FeedError, ResourceNotFound } from "@/components/RouteFeedback";
import { HashLink } from "@/components/HashLink";
import { SearchBar } from "@/components/SearchBar";
import { TimeAgo } from "@/components/TimeAgo";
import {
  blocksQO,
  mempoolQO,
  averageBlockTime,
  formatDuration,
  formatBytes,
  formatDifficulty,
  formatGasPercent,
  formatGwei,
  minerName,
  type ZcuBlock,
} from "@/lib/zcu/api";

export const Route = createFileRoute("/zcu/")({
  head: () => ({
    meta: [
      { title: "ZCU Explorer — Zero Chill Units Network" },
      {
        name: "description",
        content: "Live Zero Chill Units blocks, gas, miners, accounts, and protocol activity.",
      },
      { property: "og:title", content: "ZCU Explorer — Zero Chill Units Network" },
      {
        property: "og:description",
        content: "Real-time protocol observation for the ZCU network.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(blocksQO),
  errorComponent: FeedError,
  notFoundComponent: ResourceNotFound,
  component: HomePage,
});

function HomePage() {
  const blocks = useSuspenseQuery(blocksQO).data;
  const mempool = useQuery(mempoolQO).data;
  const latest = blocks[0];
  const cadence = averageBlockTime(blocks);
  const utilization = latest ? formatGasPercent(latest.gasUsed, latest.gasLimit) : "—";
  const miners = new Set(blocks.map((block) => block.miner.toLowerCase())).size;
  return (
    <div className="mx-auto max-w-7xl space-y-9 px-4 py-8 sm:py-12">
      <section className="flex flex-col gap-7 border-b border-border pb-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <div className="mb-2 flex items-center gap-2 font-mono text-[10px] font-bold uppercase text-primary">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
              <span className="relative inline-flex size-2 rounded-full bg-primary" />
            </span>{" "}
            Mainnet protocol feed
          </div>
          <h1 className="text-5xl font-extrabold uppercase italic leading-none sm:text-7xl">
            Zero Chill <span className="text-primary">Units</span>
          </h1>
          <p className="mt-3 max-w-xl font-mono text-xs uppercase text-muted-foreground">
            Real-time protocol observation // merged-mined proof of work
          </p>
        </div>
        <div className="w-full lg:max-w-xl">
          <SearchBar size="lg" />
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric
          icon={Box}
          label="Current height"
          value={latest ? latest.number.toLocaleString() : "—"}
          sub={cadence ? `${formatDuration(cadence)} average cadence` : "Awaiting cadence"}
        />
        <Metric
          icon={Gauge}
          label="Unit capacity"
          value={utilization}
          sub={
            latest
              ? `${latest.gasUsed.toLocaleString()} / ${latest.gasLimit.toLocaleString()} gas`
              : "No block loaded"
          }
        />
        <Metric
          icon={Cpu}
          label="Recent miners"
          value={miners.toLocaleString()}
          sub={`Across ${blocks.length} latest units`}
        />
        <Metric
          icon={Activity}
          label="Pending operations"
          value={mempool?.pending.toLocaleString() ?? "—"}
          sub={mempool ? `${mempool.queued} queued` : "Pending feed unavailable"}
        />
      </section>

      <section className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,.6fr)]">
        <LatestBlocks blocks={blocks} />
        <ProtocolPulse blocks={blocks} pending={mempool?.pending} />
      </section>
    </div>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: typeof Box;
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="panel-scan relative overflow-hidden border border-border bg-card/80 p-4 shadow-signal">
      <div className="absolute right-4 top-4 text-primary/30">
        <Icon className="size-5" />
      </div>
      <div className="label-eyebrow">{label}</div>
      <div className="mt-2 font-mono text-2xl font-bold text-foreground">{value}</div>
      <div className="mt-1 font-mono text-[10px] uppercase text-primary/80">{sub}</div>
    </div>
  );
}

function LatestBlocks({ blocks }: { blocks: ZcuBlock[] }) {
  return (
    <section className="min-w-0 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase">
          <span className="size-2 bg-primary" />
          Latest units
        </h2>
        <span className="font-mono text-[10px] uppercase text-muted-foreground">
          Live · 15s refresh
        </span>
      </div>
      <div className="w-full max-w-full overflow-x-auto border border-border bg-card/80">
        <table className="w-full min-w-[680px] text-left">
          <thead className="bg-secondary/60 font-mono text-[10px] uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-2">Height</th>
              <th className="px-4 py-2">Miner</th>
              <th className="px-4 py-2 text-right">Gas</th>
              <th className="px-4 py-2 text-right">Ops</th>
              <th className="px-4 py-2 text-right">Size</th>
            </tr>
          </thead>
          <tbody>
            {blocks.map((block) => (
              <tr key={block.hash} className="border-t border-border text-sm hover:bg-primary/5">
                <td className="px-4 py-3">
                  <Link
                    to="/zcu/block/$hash"
                    params={{ hash: block.hash }}
                    className="font-mono font-bold text-primary"
                  >
                    #{block.number.toLocaleString()}
                  </Link>
                  <div className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                    <TimeAgo unix={block.timestamp} />
                  </div>
                </td>
                <td className="px-4 py-3">
                  <HashLink hash={block.miner} kind="address" head={8} tail={6} />
                  {minerName(block.extraData) && (
                    <div className="mt-1 text-[10px] text-muted-foreground">
                      {minerName(block.extraData)}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3 text-right font-mono text-xs">
                  {formatGasPercent(block.gasUsed, block.gasLimit)}
                </td>
                <td className="px-4 py-3 text-right font-mono text-xs">{block.txCount}</td>
                <td className="px-4 py-3 text-right font-mono text-xs text-muted-foreground">
                  {formatBytes(block.size)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function ProtocolPulse({ blocks, pending }: { blocks: ZcuBlock[]; pending?: number }) {
  const latest = blocks[0];
  const named = blocks.map((block) => minerName(block.extraData)).filter(Boolean);
  const top = named[0] ?? "Unknown pool";
  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase">
        <Radio className="size-4 text-primary" />
        Protocol pulse
      </h2>
      <div className="space-y-px border border-border bg-border">
        <Pulse
          icon={Zap}
          label="Base fee"
          value={latest ? formatGwei(latest.baseFeePerGas) : "—"}
        />
        <Pulse
          icon={Gauge}
          label="Difficulty"
          value={latest ? formatDifficulty(latest.difficulty) : "—"}
        />
        <Pulse icon={Cpu} label="Latest pool signal" value={top} />
        <Pulse
          icon={Activity}
          label="Pending queue"
          value={pending != null ? `${pending.toLocaleString()} operations` : "Feed unavailable"}
        />
      </div>
      <div className="border border-primary/30 bg-primary/5 p-4">
        <div className="label-eyebrow text-primary">Latest state root</div>
        <p className="mt-2 break-all font-mono text-[11px] text-muted-foreground">
          {latest?.stateRoot ?? "—"}
        </p>
      </div>
    </section>
  );
}
function Pulse({ icon: Icon, label, value }: { icon: typeof Box; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 bg-card/90 p-4">
      <Icon className="size-4 text-primary" />
      <div className="min-w-0 flex-1">
        <div className="label-eyebrow">{label}</div>
        <div className="truncate font-mono text-sm text-foreground">{value}</div>
      </div>
    </div>
  );
}
