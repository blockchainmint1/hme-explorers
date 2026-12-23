import { notFound, createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, useQuery } from "@tanstack/react-query";
import { formatBytes, formatCoin, shortHash } from "@/lib/format";
import { NotFoundError } from "@/lib/utxo/api";
import { blockHashByHeightQO, blockQO, blockTxidsQO, tipQO } from "@/lib/utxo/queries";
import { useUtxoChain, utxoChain } from "@/lib/use-chain";
import { ResourceNotFound } from "@/components/RouteFeedback";
import { HashLink } from "@/components/HashLink";
import { TimeAgo } from "@/components/TimeAgo";

export const Route = createFileRoute("/$chain/block/$hash")({
  head: ({ params }) => {
    const c = utxoChain(params.chain);
    return {
      meta: [
        { title: `Block ${shortHash(params.hash)} — ${c.ticker} Explorer` },
        {
          name: "description",
          content: `${c.name} block ${params.hash} — full block details, transactions, and metadata.`,
        },
      ],
    };
  },
  loader: async ({ params, context: { queryClient } }) => {
    const c = utxoChain(params.chain).id;
    // Both are awaited so the server and the browser render the same list.
    const txids = queryClient.prefetchQuery(blockTxidsQO(c, params.hash));
    try {
      await queryClient.ensureQueryData(blockQO(c, params.hash));
      await txids;
    } catch (e) {
      if (e instanceof NotFoundError) throw notFound();
      throw e;
    }
  },
  notFoundComponent: () => <ResourceNotFound what="block" />,
  component: BlockPage,
});

function BlockPage() {
  const c = useUtxoChain();
  const chain = c.id;
  const { hash } = Route.useParams();
  const block = useSuspenseQuery(blockQO(chain, hash)).data;
  const txids = useQuery(blockTxidsQO(chain, hash)).data;
  const tip = useQuery(tipQO(chain)).data ?? block.height;
  const confirmations = Math.max(0, tip - block.height + 1);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 space-y-8">
      <div className="space-y-2">
        <span className="label-eyebrow">Block</span>
        <h1 className="text-3xl font-semibold font-mono">
          <span className="text-primary">#{block.height.toLocaleString()}</span>
        </h1>
        <p className="font-mono text-xs text-muted-foreground break-all">{block.id}</p>
      </div>

      {block.extras?.pool && (
        <div className="border border-primary/40 bg-primary/5 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="label-eyebrow">Mined by</span>
            <div className="text-lg font-semibold mt-0.5">{block.extras.pool.name}</div>
          </div>
          {block.extras.reward != null && (
            <div className="text-right">
              <span className="label-eyebrow">Reward</span>
              <div className="font-mono text-lg">{formatCoin(block.extras.reward, c.ticker)}</div>
              {block.extras.totalFees != null && (
                <div className="text-xs text-muted-foreground font-mono">
                  fees {formatCoin(block.extras.totalFees, c.ticker)}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <Field label="Confirmations">
          <span className={confirmations >= 6 ? "text-up" : "text-primary"}>
            {confirmations.toLocaleString()}
          </span>
        </Field>
        <Field label="Timestamp">
          {new Date(block.timestamp * 1000).toUTCString()}
          <div className="text-xs text-muted-foreground">
            <TimeAgo unix={block.timestamp} />
          </div>
        </Field>
        <Field label="Transactions">{block.tx_count}</Field>
        <Field label="Size">{formatBytes(block.size)}</Field>
        <Field label="Weight">{block.weight.toLocaleString()} WU</Field>
        <Field label="Difficulty">{block.difficulty.toLocaleString()}</Field>
        {block.extras?.avgFee != null && (
          <Field label="Avg fee">{block.extras.avgFee} sat/vB</Field>
        )}
        {block.extras?.medianFee != null && (
          <Field label="Median fee">{block.extras.medianFee} sat/vB</Field>
        )}
        <Field label="Nonce">{block.nonce}</Field>
        <Field label="Version">{block.version}</Field>
        <Field label="Bits">{block.bits}</Field>
        <Field label="Median time">{new Date(block.mediantime * 1000).toUTCString()}</Field>
        <Field label="Merkle root" wide>
          <span className="font-mono break-all">{block.merkle_root}</span>
        </Field>
        <Field label="Previous block" wide>
          <HashLink hash={block.previousblockhash} kind="block" full />
        </Field>
      </div>

      <div className="flex flex-wrap gap-3 text-sm">
        <Link
          to="/$chain/block/$hash"
          params={{ chain, hash: block.previousblockhash }}
          className="border border-border bg-card px-3 py-2 hover:border-primary font-mono"
        >
          ← Prev block
        </Link>
        {block.height < tip && <NextBlockLink height={block.height + 1} />}
      </div>

      <section className="space-y-3">
        <h2 className="label-eyebrow">Transactions {txids ? `(${txids.length})` : ""}</h2>
        <div className="border border-border bg-card divide-y divide-border">
          {!txids && (
            <div className="px-4 py-6 text-sm text-muted-foreground">Loading transactions…</div>
          )}
          {txids?.slice(0, 50).map((txid) => (
            <div key={txid} className="px-4 py-2.5">
              <HashLink hash={txid} kind="tx" head={16} tail={16} />
            </div>
          ))}
          {txids && txids.length > 50 && (
            <div className="px-4 py-3 text-xs text-muted-foreground">
              Showing first 50 of {txids.length}.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function NextBlockLink({ height }: { height: number }) {
  const c = useUtxoChain();
  const chain = c.id;
  const { data } = useQuery(blockHashByHeightQO(chain, height));
  if (!data) return null;
  return (
    <Link
      to="/$chain/block/$hash"
      params={{ chain, hash: data }}
      className="border border-border bg-card px-3 py-2 hover:border-primary font-mono"
    >
      Next block →
    </Link>
  );
}

function Field({
  label,
  children,
  wide,
}: {
  label: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div
      className={`border border-border bg-card p-4 flex flex-col gap-1 ${wide ? "sm:col-span-2 lg:col-span-3" : ""}`}
    >
      <span className="label-eyebrow">{label}</span>
      <div className="font-mono text-sm">{children}</div>
    </div>
  );
}
