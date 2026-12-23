import { loadResource } from "@/lib/zcu/loading";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { FeedError, ResourceNotFound } from "@/components/RouteFeedback";
import { TransactionTable } from "@/components/TransactionTable";
import { HashLink } from "@/components/HashLink";
import { TimeAgo } from "@/components/TimeAgo";
import {
  blockQO,
  formatBytes,
  formatDifficulty,
  formatGasPercent,
  formatGwei,
  formatZcu,
  minerName,
  shortHash,
} from "@/lib/zcu/api";

export const Route = createFileRoute("/zcu/block/$hash")({
  head: ({ params }) => ({
    meta: [
      { title: `Unit ${shortHash(params.hash)} — ZCU Explorer` },
      { name: "description", content: `Zero Chill Units block ${params.hash}.` },
      { property: "og:title", content: `ZCU unit ${shortHash(params.hash)}` },
      {
        property: "og:description",
        content: "Block details, gas usage, miner, roots, and protocol metadata.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ params, context }) =>
    loadResource(() => context.queryClient.ensureQueryData(blockQO(params.hash))),
  errorComponent: FeedError,
  notFoundComponent: ResourceNotFound,
  component: BlockPage,
});

function BlockPage() {
  const { hash } = Route.useParams();
  const { block, transactions, transactionsAvailable } = useSuspenseQuery(blockQO(hash)).data;
  const pool = minerName(block.extraData);
  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10">
      <header className="space-y-2">
        <span className="label-eyebrow">Protocol unit</span>
        <h1 className="text-5xl font-extrabold uppercase italic text-primary">
          #{block.number.toLocaleString()}
        </h1>
        <p className="break-all font-mono text-xs text-muted-foreground">{block.hash}</p>
      </header>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Timestamp">
          {new Date(block.timestamp * 1000).toISOString()}
          <div className="text-primary">
            <TimeAgo unix={block.timestamp} />
          </div>
        </Field>
        <Field label="Miner">
          <HashLink hash={block.miner} kind="address" head={10} tail={8} />
          {pool && <div className="text-primary">{pool}</div>}
        </Field>
        <Field label="Operations">{block.txCount.toLocaleString()}</Field>
        <Field label="Transaction fees">{formatZcu(block.feesWei, 10)}</Field>
        <Field label="Size">{formatBytes(block.size)}</Field>
        <Field label="Gas used">
          {block.gasUsed.toLocaleString()}
          <div>{formatGasPercent(block.gasUsed, block.gasLimit)} capacity</div>
        </Field>
        <Field label="Gas limit">{block.gasLimit.toLocaleString()}</Field>
        <Field label="Base fee">{formatGwei(block.baseFeePerGas)}</Field>
        <Field label="Difficulty">{formatDifficulty(block.difficulty)}</Field>
        <Field label="Total difficulty">{formatDifficulty(block.totalDifficulty)}</Field>
        <Field label="Nonce">{block.nonce}</Field>
        <Field label="Parent unit" wide>
          <HashLink hash={block.parentHash} kind="block" full />
        </Field>
        <Field label="State root" wide>
          <span className="break-all">{block.stateRoot}</span>
        </Field>
        <Field label="Extra data" wide>
          <span className="break-all text-[11px] text-muted-foreground">{block.extraData}</span>
        </Field>
      </div>
      <div className="flex gap-2">
        <Link
          to="/zcu/block/$hash"
          params={{ hash: block.parentHash }}
          className="border border-border bg-card px-3 py-2 font-mono text-xs hover:border-primary"
        >
          ← Previous unit
        </Link>
      </div>
      <section className="space-y-3">
        <h2 className="label-eyebrow">Transactions ({block.txCount})</h2>
        {transactionsAvailable && transactions.length ? (
          <TransactionTable transactions={transactions} />
        ) : (
          <div className="border border-border bg-card p-6 text-sm text-muted-foreground">
            {!transactionsAvailable
              ? "Block transaction feed is temporarily unavailable."
              : block.txCount === 0
                ? "No transactions were included in this unit."
                : "The backend has not returned the transactions reported in this block."}
          </div>
        )}
      </section>
    </div>
  );
}
function Field({
  label,
  children,
  wide = false,
}: {
  label: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div
      className={`panel-scan border border-border bg-card p-4 ${wide ? "sm:col-span-2 lg:col-span-4" : ""}`}
    >
      <div className="label-eyebrow">{label}</div>
      <div className="mt-2 break-words font-mono text-sm">{children}</div>
    </div>
  );
}
