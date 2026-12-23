import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, useQuery } from "@tanstack/react-query";
import { formatHashrate } from "@/lib/format";
import type { NetworkPeer } from "@/lib/utxo/chain.functions";
import { connQO, diffQO, hashpsQO, peersQO } from "@/lib/utxo/queries";
import { useUtxoChain, utxoChain } from "@/lib/use-chain";
import { StatTile } from "@/components/StatTile";

export const Route = createFileRoute("/$chain/network")({
  head: ({ params }) => {
    const c = utxoChain(params.chain);
    return {
      meta: [
        { title: `Network Peers — ${c.ticker} Explorer` },
        {
          name: "description",
          content: `${c.name} network peers, connection counts, hashrate, and addnode entries for your wallet.`,
        },
        { property: "og:title", content: `${c.name} Network Peers` },
      ],
    };
  },
  loader: ({ params, context: { queryClient } }) => {
    const c = utxoChain(params.chain).id;
    void queryClient.ensureQueryData(peersQO(c)).catch(() => {});
    void queryClient.ensureQueryData(connQO(c)).catch(() => {});
    void queryClient.ensureQueryData(hashpsQO(c)).catch(() => {});
  },
  component: NetworkPage,
});

function NetworkPage() {
  const c = useUtxoChain();
  const chain = c.id;
  const peerList = useSuspenseQuery(peersQO(chain)).data;
  const peers = peerList ?? [];
  const conn = useSuspenseQuery(connQO(chain)).data;
  const hashps = useSuspenseQuery(hashpsQO(chain)).data;
  const diff = useQuery(diffQO(chain)).data;

  const countries = countryBreakdown(peers);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 space-y-8">
      <div className="space-y-2">
        <span className="label-eyebrow">Network</span>
        <h1 className="text-3xl font-semibold tracking-tight">Peers & nodes</h1>
        <p className="text-sm text-muted-foreground max-w-xl">
          {c.name} network peers connected to the explorer node right now. Use the addnode lines
          below to bootstrap your wallet.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatTile label="Connected peers" value={conn == null ? "—" : String(conn)} />
        <StatTile label="Network hashrate" value={hashps == null ? "—" : formatHashrate(hashps)} />
        <StatTile
          label="Avg block time"
          value={
            diff
              ? `${((diff.timeAvg > 10_000 ? diff.timeAvg / 1000 : diff.timeAvg) / 60).toFixed(2)} min`
              : "—"
          }
        />
        <StatTile
          label="Next retarget"
          value={diff ? `#${diff.nextRetargetHeight.toLocaleString()}` : "—"}
        />
      </div>

      {countries.some((c) => c.code) && (
        <section className="space-y-3">
          <h2 className="label-eyebrow">Geographic distribution</h2>
          <div className="border border-border bg-card p-4 space-y-2">
            {countries.map((c) => (
              <div key={c.code} className="grid grid-cols-12 items-center gap-3 text-sm">
                <div className="col-span-4 sm:col-span-3 flex items-center gap-2">
                  <span>{c.code ? flagEmoji(c.code) : "🌐"}</span>
                  <span className="truncate">{c.name || "Unknown"}</span>
                </div>
                <div className="col-span-6 sm:col-span-8">
                  <div className="h-2 bg-secondary rounded-full overflow-hidden">
                    <div className="h-full bg-primary" style={{ width: `${c.pct}%` }} />
                  </div>
                </div>
                <div className="col-span-2 sm:col-span-1 text-right font-mono text-xs text-muted-foreground">
                  {c.count}
                </div>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            Based on the peers currently connected to our explorer node.
          </p>
        </section>
      )}

      {peerList == null ? (
        <section className="border border-border bg-card p-6 space-y-2">
          <h2 className="label-eyebrow">Peers</h2>
          <p className="text-sm">The peer list is unavailable right now.</p>
          <p className="text-xs text-muted-foreground">
            Peer details come from the explorer's own {c.name} node, which did not answer. Chain
            data above is unaffected.
          </p>
        </section>
      ) : (
        <>
          <section className="space-y-3">
            <h2 className="label-eyebrow">Peers ({peers.length})</h2>
            <div className="border border-border bg-card overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-xs text-muted-foreground bg-secondary/40">
                  <tr>
                    <th className="text-left px-4 py-2 font-normal">Address</th>
                    <th className="text-left px-4 py-2 font-normal">Protocol</th>
                    <th className="text-left px-4 py-2 font-normal">Sub-version</th>
                    <th className="text-left px-4 py-2 font-normal">Country</th>
                  </tr>
                </thead>
                <tbody>
                  {peers.map((p: NetworkPeer) => (
                    <tr
                      key={`${p.address}:${p.port}`}
                      className="border-t border-border hover:bg-secondary/30"
                    >
                      <td className="px-4 py-2 font-mono">{p.address}</td>
                      <td className="px-4 py-2 font-mono text-muted-foreground">{p.protocol}</td>
                      <td className="px-4 py-2 font-mono text-xs text-muted-foreground">
                        {p.version}
                      </td>
                      <td className="px-4 py-2 text-muted-foreground">
                        {p.country_code ? `${flagEmoji(p.country_code)} ` : ""}
                        {p.country || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="label-eyebrow">addnode lines</h2>
            <p className="text-xs text-muted-foreground">
              Paste these into your <span className="font-mono">{c.confFile}</span> and restart your
              wallet to bootstrap connections.
            </p>
            <pre className="border border-border bg-card p-4 text-xs font-mono overflow-x-auto">
              {peers.map((p: NetworkPeer) => `addnode=${p.address}`).join("\n")}
            </pre>
          </section>
        </>
      )}
    </div>
  );
}

function flagEmoji(cc: string): string {
  if (!cc || cc.length !== 2) return "";
  return String.fromCodePoint(
    ...cc
      .toUpperCase()
      .split("")
      .map((c) => 0x1f1e6 - 65 + c.charCodeAt(0)),
  );
}

function countryBreakdown(peers: NetworkPeer[]) {
  const counts = new Map<string, { code: string; name: string; count: number }>();
  for (const p of peers) {
    const code = (p.country_code || "").toUpperCase();
    const key = code || "__";
    const cur = counts.get(key) ?? { code, name: p.country || "", count: 0 };
    cur.count += 1;
    if (!cur.name && p.country) cur.name = p.country;
    counts.set(key, cur);
  }
  const total = peers.length || 1;
  return [...counts.values()]
    .sort((a, b) => b.count - a.count)
    .map((c) => ({ ...c, pct: (c.count / total) * 100 }));
}
