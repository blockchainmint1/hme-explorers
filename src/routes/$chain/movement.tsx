import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import type { LargeMovement } from "@/lib/utxo/chain.functions";
import { movementQO } from "@/lib/utxo/queries";
import { useUtxoChain, utxoChain } from "@/lib/use-chain";
import { HashLink } from "@/components/HashLink";
import { TimeAgo } from "@/components/TimeAgo";

export const Route = createFileRoute("/$chain/movement")({
  head: ({ params }) => {
    const c = utxoChain(params.chain);
    return {
      meta: [
        { title: `Coin Movements — ${c.ticker} Explorer` },
        {
          name: "description",
          content: `Large ${c.name} movements — transactions of 5,000 ${c.ticker} or more, sorted newest first.`,
        },
        { property: "og:title", content: `${c.name} Coin Movements` },
      ],
    };
  },
  loader: ({ params, context: { queryClient } }) =>
    queryClient.ensureQueryData(movementQO(utxoChain(params.chain).id)),
  component: MovementPage,
});

function MovementPage() {
  const c = useUtxoChain();
  const chain = c.id;
  const txs = useSuspenseQuery(movementQO(chain)).data;
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 space-y-6">
      <div className="space-y-2">
        <span className="label-eyebrow">Movement</span>
        <h1 className="text-3xl font-semibold tracking-tight">Large coin movements</h1>
        <p className="text-sm text-muted-foreground max-w-xl">
          Transactions where 5,000 {c.ticker} or more moved in a single transaction, from roughly
          the last 45 blocks. Newest first.
        </p>
      </div>

      <div className="border border-border bg-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-xs text-muted-foreground bg-secondary/40">
            <tr>
              <th className="text-left px-4 py-2 font-normal">Block</th>
              <th className="text-left px-4 py-2 font-normal">Tx</th>
              <th className="text-right px-4 py-2 font-normal">Recipients</th>
              <th className="text-right px-4 py-2 font-normal">Amount</th>
              <th className="text-right px-4 py-2 font-normal">When</th>
            </tr>
          </thead>
          <tbody>
            {txs.map((t: LargeMovement) => (
              <tr key={t.txid} className="border-t border-border hover:bg-secondary/30">
                <td className="px-4 py-2 font-mono">
                  <Link
                    to="/$chain/block/$hash"
                    params={{ chain, hash: t.blockhash }}
                    className="text-primary hover:underline"
                  >
                    #{t.blockindex.toLocaleString()}
                  </Link>
                </td>
                <td className="px-4 py-2 font-mono truncate max-w-[280px]">
                  <HashLink hash={t.txid} kind="tx" head={10} tail={8} />
                </td>
                <td className="px-4 py-2 text-right font-mono text-muted-foreground">
                  {t.recipients}
                </td>
                <td className="px-4 py-2 text-right font-mono">
                  {t.amount.toLocaleString(undefined, {
                    maximumFractionDigits: 4,
                  })}{" "}
                  <span className="text-muted-foreground">{c.ticker}</span>
                </td>
                <td className="px-4 py-2 text-right font-mono text-muted-foreground">
                  <TimeAgo unix={t.timestamp} />
                </td>
              </tr>
            ))}
            {txs.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                  No transfers of 5,000 {c.ticker} or more in the most recent blocks.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
