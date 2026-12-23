import { notFound, createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { formatBytes, formatCoin, shortHash, timeAgo } from "@/lib/format";
import { NotFoundError } from "@/lib/utxo/api";
import { txQO } from "@/lib/utxo/queries";
import { useUtxoChain, utxoChain } from "@/lib/use-chain";
import { ResourceNotFound } from "@/components/RouteFeedback";
import { HashLink } from "@/components/HashLink";

export const Route = createFileRoute("/$chain/tx/$txid")({
  head: ({ params }) => {
    const c = utxoChain(params.chain);
    return {
      meta: [
        { title: `Tx ${shortHash(params.txid)} — ${c.ticker} Explorer` },
        {
          name: "description",
          content: `${c.name} transaction ${params.txid} — inputs, outputs, fee, and confirmation status.`,
        },
      ],
    };
  },
  loader: async ({ params, context: { queryClient } }) => {
    try {
      await queryClient.ensureQueryData(txQO(utxoChain(params.chain).id, params.txid));
    } catch (e) {
      if (e instanceof NotFoundError) throw notFound();
      throw e;
    }
  },
  notFoundComponent: () => <ResourceNotFound what="transaction" />,
  component: TxPage,
});

function TxPage() {
  const c = useUtxoChain();
  const chain = c.id;
  const { txid } = Route.useParams();
  const tx = useSuspenseQuery(txQO(chain, txid)).data;

  const totalOut = tx.vout.reduce((s, v) => s + v.value, 0);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 space-y-8">
      <div className="space-y-2">
        <span className="label-eyebrow">Transaction</span>
        <h1 className="font-mono text-lg sm:text-xl break-all text-primary">{tx.txid}</h1>
        <div className="flex flex-wrap gap-2 text-xs">
          <Badge>{tx.status.confirmed ? "Confirmed" : "Unconfirmed"}</Badge>
          {tx.status.block_height != null &&
            (tx.status.block_hash ? (
              <Link
                to="/$chain/block/$hash"
                params={{ chain, hash: tx.status.block_hash }}
                className="hover:text-primary"
              >
                <Badge>In block #{tx.status.block_height.toLocaleString()}</Badge>
              </Link>
            ) : (
              <Badge>In block #{tx.status.block_height.toLocaleString()}</Badge>
            ))}
          {tx.status.block_time && <Badge>{timeAgo(tx.status.block_time)}</Badge>}
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Field label="Fee">{formatCoin(tx.fee, c.ticker)}</Field>
        <Field label="Size">{formatBytes(tx.size)}</Field>
        <Field label="Weight">{tx.weight.toLocaleString()} WU</Field>
        <Field label="Output total">{formatCoin(totalOut, c.ticker)}</Field>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <section className="space-y-3">
          <h2 className="label-eyebrow">Inputs ({tx.vin.length})</h2>
          <div className="border border-border bg-card divide-y divide-border">
            {tx.vin.map((vin, i) => (
              <div key={i} className="px-4 py-3 text-sm space-y-1">
                {vin.is_coinbase ? (
                  <span className="text-accent font-mono">COINBASE (newly mined)</span>
                ) : vin.prevout?.scriptpubkey_address ? (
                  <>
                    <HashLink
                      hash={vin.prevout.scriptpubkey_address}
                      kind="address"
                      head={14}
                      tail={10}
                    />
                    <div className="font-mono text-xs text-muted-foreground">
                      {vin.prevout ? formatCoin(vin.prevout.value, c.ticker) : ""}
                    </div>
                  </>
                ) : (
                  <span className="font-mono text-xs text-muted-foreground break-all">
                    {vin.txid}:{vin.vout}
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="label-eyebrow">Outputs ({tx.vout.length})</h2>
          <div className="border border-border bg-card divide-y divide-border">
            {tx.vout.map((vout, i) => (
              <div key={i} className="px-4 py-3 text-sm space-y-1">
                {vout.scriptpubkey_address ? (
                  <HashLink hash={vout.scriptpubkey_address} kind="address" head={14} tail={10} />
                ) : (
                  <span className="font-mono text-xs text-muted-foreground">
                    {vout.scriptpubkey_type}
                  </span>
                )}
                <div className="font-mono text-xs text-muted-foreground">
                  {formatCoin(vout.value, c.ticker)}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border border-border bg-card p-4 flex flex-col gap-1">
      <span className="label-eyebrow">{label}</span>
      <div className="font-mono text-sm">{children}</div>
    </div>
  );
}

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="border border-border bg-secondary px-2 py-1 font-mono uppercase tracking-wider text-[10px]">
      {children}
    </span>
  );
}
