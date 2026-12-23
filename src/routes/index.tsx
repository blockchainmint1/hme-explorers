import { createFileRoute } from "@tanstack/react-router";
import { useQuery, type QueryClient } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { ChainLink } from "@/components/HashLink";
import { ChainMark, chainTextClass } from "@/components/Logo";
import { PathLink } from "@/components/PathLink";
import { SearchBar } from "@/components/SearchBar";
import { TimeAgo } from "@/components/TimeAgo";
import { CHAINS, CHAIN_IDS, UTXO_CHAIN_IDS, type ChainId } from "@/lib/chains";
import { formatDifficulty, shortHash } from "@/lib/format";
import { blocksQO as utxoBlocksQO, mempoolQO as utxoMempoolQO } from "@/lib/utxo/queries";
import { blocksQO as zcuBlocksQO, mempoolQO as zcuMempoolQO } from "@/lib/zcu/api";

// Give the upstreams a moment so the first paint carries live numbers, but
// never hold the page for a slow chain: anything late fills in on the client.
function prefetch(queryClient: QueryClient) {
  const all = Promise.allSettled([
    ...UTXO_CHAIN_IDS.flatMap((c) => [
      queryClient.ensureQueryData(utxoBlocksQO(c)),
      queryClient.ensureQueryData(utxoMempoolQO(c)),
    ]),
    queryClient.ensureQueryData(zcuBlocksQO),
    queryClient.ensureQueryData(zcuMempoolQO),
  ]);
  return Promise.race([all, new Promise((resolve) => setTimeout(resolve, 2500))]);
}

export const Route = createFileRoute("/")({
  loader: async ({ context: { queryClient } }) => {
    await prefetch(queryClient);
  },
  component: Hub,
});

/** One chain's headline numbers in a common shape. */
interface Snapshot {
  height: number;
  lastBlockTime: number;
  pending: number | null;
  difficulty: number | null;
  blocks: FeedBlock[];
}

interface FeedBlock {
  chain: ChainId;
  height: number;
  hash: string;
  time: number;
  txCount: number;
}

type ChainState =
  | { status: "ready"; data: Snapshot }
  | { status: "loading" }
  | { status: "unavailable" };

function useUtxoSnapshot(chain: "txc" | "isk"): ChainState {
  const blocks = useQuery(utxoBlocksQO(chain));
  const mempool = useQuery(utxoMempoolQO(chain));
  const list = blocks.data;
  if (!list?.length) return { status: blocks.isError ? "unavailable" : "loading" };
  return {
    status: "ready",
    data: {
      height: list[0].height,
      lastBlockTime: list[0].timestamp,
      pending: mempool.data?.count ?? null,
      difficulty: list[0].difficulty,
      blocks: list.map((b) => ({
        chain,
        height: b.height,
        hash: b.id,
        time: b.timestamp,
        txCount: b.tx_count,
      })),
    },
  };
}

function useZcuSnapshot(): ChainState {
  const blocks = useQuery(zcuBlocksQO);
  const mempool = useQuery(zcuMempoolQO);
  const list = blocks.data;
  if (!list?.length) return { status: blocks.isError ? "unavailable" : "loading" };
  const difficulty = Number(list[0].difficulty);
  return {
    status: "ready",
    data: {
      height: list[0].number,
      lastBlockTime: list[0].timestamp,
      pending: mempool.data ? mempool.data.pending : null,
      difficulty: Number.isFinite(difficulty) ? difficulty : null,
      blocks: list.map((b) => ({
        chain: "zcu",
        height: b.number,
        hash: b.hash,
        time: b.timestamp,
        txCount: b.txCount,
      })),
    },
  };
}

const CARD_ACCENT: Record<ChainId, string> = {
  txc: "hover:border-txc focus-visible:border-txc",
  isk: "hover:border-isk focus-visible:border-isk",
  zcu: "hover:border-zcu focus-visible:border-zcu",
};
const BAR: Record<ChainId, string> = { txc: "bg-txc", isk: "bg-isk", zcu: "bg-zcu" };

function Hub() {
  const states: Record<ChainId, ChainState> = {
    txc: useUtxoSnapshot("txc"),
    isk: useUtxoSnapshot("isk"),
    zcu: useZcuSnapshot(),
  };

  const feed = CHAIN_IDS.flatMap((id) => {
    const s = states[id];
    return s.status === "ready" ? s.data.blocks : [];
  })
    .sort((a, b) => b.time - a.time || a.chain.localeCompare(b.chain))
    .slice(0, 12);

  return (
    <div className="mx-auto max-w-7xl space-y-14 px-4 py-10 sm:py-16">
      <section className="mx-auto max-w-3xl space-y-6 text-center">
        <span className="label-eyebrow">honest.money · block explorer</span>
        <h1 className="font-display text-4xl font-semibold uppercase leading-[1.05] tracking-tight sm:text-6xl">
          Three chains.
          <br />
          <span className="text-primary">One place to verify.</span>
        </h1>
        <p className="mx-auto max-w-xl text-muted-foreground">
          Paste any block height, hash, transaction or address. The explorer works out which chain
          it belongs to and takes you straight there.
        </p>
        <div className="mx-auto max-w-2xl text-left">
          <SearchBar size="lg" />
        </div>
      </section>

      <section aria-label="Chains" className="grid gap-4 lg:grid-cols-3">
        {CHAIN_IDS.map((id) => (
          <ChainCard key={id} id={id} state={states[id]} />
        ))}
      </section>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="label-eyebrow">Latest blocks · all chains</h2>
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            live
          </span>
        </div>
        <div className="overflow-x-auto border border-border bg-card">
          <table className="w-full min-w-[34rem] text-sm">
            <thead>
              <tr className="border-b border-border text-left">
                <th className="label-eyebrow px-4 py-2.5 font-semibold">Chain</th>
                <th className="label-eyebrow px-4 py-2.5 font-semibold">Height</th>
                <th className="label-eyebrow px-4 py-2.5 font-semibold">Hash</th>
                <th className="label-eyebrow px-4 py-2.5 text-right font-semibold">Txs</th>
                <th className="label-eyebrow px-4 py-2.5 text-right font-semibold">Age</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {feed.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                    {CHAIN_IDS.every((id) => states[id].status === "unavailable")
                      ? "Block feeds are unavailable right now. Nothing on chain has changed; try again in a minute."
                      : "Loading the latest blocks…"}
                  </td>
                </tr>
              ) : (
                feed.map((b) => (
                  <tr key={`${b.chain}-${b.hash}`} className="hover:bg-secondary/50">
                    <td className="px-4 py-2.5">
                      <span className="inline-flex items-center gap-2 font-mono text-xs font-semibold">
                        <ChainMark chain={b.chain} className="size-4" />
                        {CHAINS[b.chain].ticker}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums">
                      <ChainLink
                        chain={b.chain}
                        kind="block"
                        id={b.hash}
                        className={`hover:underline ${chainTextClass(b.chain)}`}
                      >
                        {b.height.toLocaleString("en-US")}
                      </ChainLink>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">
                      {shortHash(b.hash, 10, 8)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{b.txCount}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right text-muted-foreground">
                      <TimeAgo unix={b.time} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function ChainCard({ id, state }: { id: ChainId; state: ChainState }) {
  const chain = CHAINS[id];
  const data = state.status === "ready" ? state.data : null;
  const dash = state.status === "loading" ? "…" : "—";
  return (
    <PathLink
      path={`/${id}`}
      className={`group relative flex flex-col gap-5 border border-border bg-card p-5 transition-colors ${CARD_ACCENT[id]}`}
    >
      <span className={`absolute inset-x-0 top-0 h-0.5 ${BAR[id]}`} aria-hidden />
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <ChainMark chain={id} className="size-9" />
          <div>
            <h2 className="text-lg font-semibold leading-tight tracking-tight">{chain.name}</h2>
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              {chain.ticker} · {chain.descriptor}
            </p>
          </div>
        </div>
        <ArrowRight
          className={`mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 ${chainTextClass(id)}`}
          aria-hidden
        />
      </div>
      <p className="text-sm text-muted-foreground">{chain.tagline}</p>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border pt-4">
        <Stat label="Block height" value={data ? data.height.toLocaleString("en-US") : dash} />
        <Stat label="Last block" value={data ? <TimeAgo unix={data.lastBlockTime} /> : dash} />
        <Stat
          label="Pending txs"
          value={data?.pending != null ? data.pending.toLocaleString("en-US") : dash}
        />
        <Stat
          label="Difficulty"
          value={data?.difficulty != null ? formatDifficulty(data.difficulty) : dash}
        />
      </dl>
      {state.status === "unavailable" && (
        <p className="font-mono text-xs text-destructive">
          Live data is unavailable right now. The explorer pages still open.
        </p>
      )}
    </PathLink>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="label-eyebrow">{label}</dt>
      <dd
        className="mt-1 font-mono text-base tabular-nums text-foreground"
        suppressHydrationWarning
      >
        {value}
      </dd>
    </div>
  );
}
