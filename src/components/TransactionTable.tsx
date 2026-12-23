import { Link } from "@tanstack/react-router";
import { HashLink } from "./HashLink";
import { TimeAgo } from "./TimeAgo";
import { formatZcu, transactionHash, transactionStatus, type ZcuTransaction } from "@/lib/zcu/api";

export function TransactionTable({
  transactions,
  account,
}: {
  transactions: ZcuTransaction[];
  account?: string;
}) {
  return (
    <div className="max-w-full overflow-x-auto border border-border bg-card">
      <table className="w-full min-w-[840px] text-left text-xs">
        <thead className="bg-secondary/50 font-mono uppercase text-muted-foreground">
          <tr>
            <th className="px-4 py-3">Transaction</th>
            <th className="px-4 py-3">Block / time</th>
            <th className="px-4 py-3">{account ? "Direction" : "From / to"}</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3 text-right">Value</th>
            <th className="px-4 py-3 text-right">Fee</th>
          </tr>
        </thead>
        <tbody>
          {transactions.map((tx, index) => {
            const hash = transactionHash(tx);
            const direction =
              tx.direction ??
              (tx.from?.toLowerCase() === account?.toLowerCase()
                ? "out"
                : tx.to?.toLowerCase() === account?.toLowerCase()
                  ? "in"
                  : null);
            return (
              <tr key={hash || index} className="border-t border-border">
                <td className="px-4 py-3">
                  {hash ? (
                    <HashLink hash={hash} kind="tx" head={10} tail={8} />
                  ) : (
                    "Hash unavailable"
                  )}
                </td>
                <td className="space-y-1 px-4 py-3">
                  {tx.blockNumber != null ? (
                    <Link
                      to="/zcu/block/$hash"
                      params={{ hash: String(tx.blockNumber) }}
                      className="font-mono text-primary"
                    >
                      #{tx.blockNumber.toLocaleString()}
                    </Link>
                  ) : (
                    "Pending"
                  )}
                  <div className="text-muted-foreground">
                    {tx.timestamp != null ? (
                      <span title={new Date(tx.timestamp * 1000).toISOString()}>
                        <TimeAgo unix={tx.timestamp} />
                      </span>
                    ) : (
                      "Time unavailable"
                    )}
                  </div>
                </td>
                <td className="px-4 py-3">
                  {account ? (
                    direction === "in" ? (
                      "Incoming"
                    ) : direction === "out" ? (
                      "Outgoing"
                    ) : (
                      "—"
                    )
                  ) : (
                    <div className="space-y-1">
                      {tx.from && <HashLink hash={tx.from} kind="address" head={6} tail={4} />}
                      <div>
                        {tx.to ? (
                          <HashLink hash={tx.to} kind="address" head={6} tail={4} />
                        ) : (
                          "Contract creation"
                        )}
                      </div>
                    </div>
                  )}
                </td>
                <td className="px-4 py-3">{transactionStatus(tx)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-right font-mono">
                  {formatZcu(tx.value, 8)}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-muted-foreground">
                  {formatZcu(tx.feeWei ?? tx.fee, 8)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
