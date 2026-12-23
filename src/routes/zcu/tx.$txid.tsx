import { loadResource } from "@/lib/zcu/loading";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { HashLink } from "@/components/HashLink";
import { TimeAgo } from "@/components/TimeAgo";
import { FeedError, ResourceNotFound } from "@/components/RouteFeedback";
import {
  txQO,
  formatGwei,
  formatZcu,
  shortHash,
  transactionHash,
  transactionStatus,
} from "@/lib/zcu/api";

export const Route = createFileRoute("/zcu/tx/$txid")({
  head: ({ params }) => ({
    meta: [
      { title: `Transaction ${shortHash(params.txid)} — ZCU Explorer` },
      { name: "description", content: `Zero Chill Units transaction ${params.txid}.` },
      { property: "og:title", content: `ZCU transaction ${shortHash(params.txid)}` },
      {
        property: "og:description",
        content: "Inspect sender, recipient, value, fees, execution status, and event logs.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ params, context }) =>
    loadResource(() => context.queryClient.ensureQueryData(txQO(params.txid))),
  errorComponent: FeedError,
  notFoundComponent: ResourceNotFound,
  component: TransactionPage,
});
function TransactionPage() {
  const { txid } = Route.useParams();
  const tx = useSuspenseQuery(txQO(txid)).data;
  const hash = transactionHash(tx) || txid;
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10">
      <header className="space-y-2">
        <span className="label-eyebrow">Protocol transaction</span>
        <h1 className="break-all font-mono text-xl font-bold text-primary">{hash}</h1>
        <div className="inline-flex border border-primary/30 bg-primary/5 px-2 py-1 font-mono text-[10px] uppercase text-primary">
          {transactionStatus(tx)}
        </div>
      </header>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Value">{formatZcu(tx.value)}</Field>
        <Field label="Block">
          {tx.blockHash ? (
            <HashLink hash={tx.blockHash} kind="block" />
          ) : tx.blockNumber != null ? (
            <HashLink hash={String(tx.blockNumber)} kind="block" />
          ) : (
            "Pending"
          )}
        </Field>
        <Field label="Nonce">{String(tx.nonce ?? "—")}</Field>
        <Field label="Status">{transactionStatus(tx)}</Field>
        <Field label="Timestamp">
          {tx.timestamp != null ? (
            <>
              <time dateTime={new Date(tx.timestamp * 1000).toISOString()}>
                {new Date(tx.timestamp * 1000).toISOString()}
              </time>
              <div className="mt-1 text-muted-foreground">
                <TimeAgo unix={tx.timestamp} />
              </div>
            </>
          ) : (
            "—"
          )}
        </Field>
        <Field label="Transaction index">{tx.txIndex ?? tx.transactionIndex ?? "—"}</Field>
        <Field label="Transaction fee">{formatZcu(tx.feeWei ?? tx.fee, 10)}</Field>
        <Field label="Priority fee cap">{formatGwei(tx.maxPriorityFeePerGas)}</Field>
        <Field label="From" wide>
          {tx.from ? <HashLink hash={tx.from} kind="address" full /> : "—"}
        </Field>
        <Field label={tx.to ? "To" : "Created contract"} wide>
          {tx.to ? (
            <HashLink hash={tx.to} kind="address" full />
          ) : tx.contractAddress ? (
            <HashLink hash={tx.contractAddress} kind="address" full />
          ) : (
            "Contract creation · address unavailable"
          )}
        </Field>
        <Field label="Gas limit">{String(tx.gasLimit ?? tx.gas ?? "—")}</Field>
        <Field label="Gas used">{String(tx.gasUsed ?? "—")}</Field>
        <Field label="Gas price">{formatGwei(tx.gasPrice)}</Field>
        <Field label="Max fee">{formatGwei(tx.maxFeePerGas)}</Field>
        <Field label="Input data" wide>
          <span className="break-all text-[11px] text-muted-foreground">{tx.input ?? "—"}</span>
        </Field>
      </div>
      <section className="space-y-3">
        <h2 className="label-eyebrow">Event logs ({tx.logs?.length ?? "—"})</h2>
        {tx.logs ? (
          tx.logs.length ? (
            <div className="divide-y divide-border border border-border bg-card">
              {tx.logs.map((log, index) => (
                <div key={log.logIndex ?? index} className="space-y-3 p-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono text-xs text-muted-foreground">
                      Log {log.logIndex ?? index}
                    </span>
                    <HashLink hash={log.address} kind="address" full />
                  </div>
                  <dl className="space-y-2 text-xs">
                    {log.topics.map((topic, topicIndex) => (
                      <div key={topicIndex}>
                        <dt className="label-eyebrow">Topic {topicIndex}</dt>
                        <dd className="mt-1 break-all font-mono">{topic}</dd>
                      </div>
                    ))}
                    <div>
                      <dt className="label-eyebrow">Data</dt>
                      <dd className="mt-1 break-all font-mono text-muted-foreground">{log.data}</dd>
                    </div>
                  </dl>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No event logs were emitted.</p>
          )
        ) : (
          <p className="text-sm text-muted-foreground">
            Event logs were not provided by the backend.
          </p>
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
      className={`border border-border bg-card p-4 ${wide ? "sm:col-span-2 lg:col-span-4" : ""}`}
    >
      <div className="label-eyebrow">{label}</div>
      <div className="mt-2 break-words font-mono text-sm">{children}</div>
    </div>
  );
}
