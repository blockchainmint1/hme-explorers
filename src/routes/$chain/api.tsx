import { createFileRoute } from "@tanstack/react-router";
import { CANONICAL_ORIGIN, type UtxoChainMeta } from "@/lib/chains";
import { useUtxoChain, utxoChain } from "@/lib/use-chain";

export const Route = createFileRoute("/$chain/api")({
  head: ({ params }) => {
    const c = utxoChain(params.chain);
    return {
      meta: [
        { title: `API — ${c.ticker} Explorer` },
        {
          name: "description",
          content: `Public REST API endpoints for ${c.name} network data — blocks, transactions, mempool, fees, and difficulty.`,
        },
        { property: "og:title", content: `${c.name} Explorer API` },
      ],
    };
  },
  component: ApiPage,
});

type Group = {
  title: string;
  description: string;
  base?: string;
  endpoints: { method: "GET"; path: string; description: string }[];
};

// Fill path placeholders with real on-chain values so every docs link opens a
// working example.
function exampleUrl(c: UtxoChainMeta, path: string): string {
  const ex = c.examples;
  const isAddr = /address|balance|\/qr\//i.test(path);
  return path
    .replace(/\{(hash|address)\}/g, isAddr ? ex.address : ex.block)
    .replace(/\{(txid|id)\}/g, ex.tx)
    .replace(/\{h\}/g, /getblockhash/.test(path) ? "1000" : ex.block)
    .replace(/\{start\}/g, "0")
    .replace(/\{length\}/g, "10")
    .replace(/\{min\}/g, "5000")
    .replace(/\{height\}|\{startHeight\}|\{index\}/g, "1000")
    .replace(/\{[^}]+\}/g, "100");
}

function buildGroups(c: UtxoChainMeta): Group[] {
  const legacyHost = c.legacyHosts[0];
  return [
    {
      title: "Blocks",
      description: "Read block data, by height or hash.",
      endpoints: [
        {
          method: "GET",
          path: "/api/v1/blocks/tip/height",
          description: "Current chain tip height.",
        },
        { method: "GET", path: "/api/v1/blocks/tip/hash", description: "Current chain tip hash." },
        { method: "GET", path: "/api/v1/blocks", description: "Latest 10 confirmed blocks." },
        {
          method: "GET",
          path: "/api/v1/blocks/{startHeight}",
          description: "10 blocks starting at height.",
        },
        { method: "GET", path: "/api/v1/block/{hash}", description: "Block details by hash." },
        { method: "GET", path: "/api/v1/block/{hash}/txids", description: "All txids in a block." },
        {
          method: "GET",
          path: "/api/v1/block-height/{height}",
          description: "Block hash for a given height.",
        },
      ],
    },
    {
      title: "Transactions",
      description: "Inspect any confirmed or pending transaction.",
      endpoints: [
        {
          method: "GET",
          path: "/api/v1/tx/{txid}",
          description: "Decoded transaction with status.",
        },
      ],
    },
    {
      title: "Addresses",
      description: `Balances and history for any ${c.ticker} address.`,
      endpoints: [
        {
          method: "GET",
          path: "/api/v1/address/{address}",
          description: "Balance and tx counts (chain + mempool).",
        },
        {
          method: "GET",
          path: "/api/v1/address/{address}/txs",
          description: "Recent transactions for an address.",
        },
        {
          method: "GET",
          path: "/api/address/_richlist?limit=500",
          description: "Top holders (up to 500).",
        },
      ],
    },
    {
      title: "Legacy explorer endpoints",
      description: `Mirrors of the old ${legacyHost} Iquidus API, answered by this explorer. Anything still pointing at ${legacyHost} keeps working unchanged.`,
      base: `${CANONICAL_ORIGIN}/${c.id}`,
      endpoints: [
        { method: "GET", path: "/api/getdifficulty", description: "Current network difficulty." },
        { method: "GET", path: "/api/getconnectioncount", description: "Peer count." },
        { method: "GET", path: "/api/getblockcount", description: "Current tip height." },
        {
          method: "GET",
          path: "/api/getblockhash?index={h}",
          description: "Block hash for a height.",
        },
        { method: "GET", path: "/api/getblock?hash={h}", description: "Raw block by hash." },
        {
          method: "GET",
          path: "/api/getrawtransaction?txid={id}&decrypt=1",
          description: "Raw transaction.",
        },
        {
          method: "GET",
          path: "/api/getmoneysupply",
          description: `Circulating supply (${c.ticker}).`,
        },
        { method: "GET", path: "/api/getnetworkhashps", description: "Network hashrate (H/s)." },
        { method: "GET", path: "/api/getvotelist", description: "Current vote list." },
        {
          method: "GET",
          path: "/api/getmasternodecount",
          description: `Masternode count (0 for ${c.ticker}).`,
        },
        { method: "GET", path: "/ext/getmoneysupply", description: "Circulating supply." },
        {
          method: "GET",
          path: "/ext/getlasttxs/0/{min}/{count}",
          description: `Recent large movements ≥ min ${c.ticker}.`,
        },
        { method: "GET", path: "/ext/getnetworkpeers", description: "Known peers." },
        { method: "GET", path: "/ext/getcurrentprice", description: "Current USD price." },
        {
          method: "GET",
          path: "/ext/getaddress/{hash}",
          description: "Address info from the legacy index.",
        },
        {
          method: "GET",
          path: "/ext/getaddresstxs/{hash}/{start}/{length}",
          description: "Recent txs for an address.",
        },
        { method: "GET", path: "/ext/getbalance/{hash}", description: "Balance for an address." },
        {
          method: "GET",
          path: "/ext/gettx/{txid}",
          description: "Transaction info from the legacy index.",
        },
        { method: "GET", path: "/ext/getdistribution", description: "Wealth distribution stats." },
        { method: "GET", path: "/ext/getbasicstats", description: "Basic stats bundle." },
        { method: "GET", path: "/ext/getsummary", description: "Full summary bundle." },
        { method: "GET", path: "/qr/{hash}", description: "SVG QR code for an address." },
      ],
    },
    {
      title: "Mempool & fees",
      description: "What's pending right now and what to pay.",
      endpoints: [
        {
          method: "GET",
          path: "/api/v1/mempool",
          description: "Pending tx count, vsize, total fee.",
        },
        { method: "GET", path: "/api/v1/fees/recommended", description: "Suggested sat/vB rates." },
        {
          method: "GET",
          path: "/api/v1/statistics/2h",
          description: "Mempool history, last 2 hours.",
        },
      ],
    },
    {
      title: "Mining",
      description: "Difficulty and rewards.",
      endpoints: [
        {
          method: "GET",
          path: "/api/v1/difficulty-adjustment",
          description: "Next retarget projection.",
        },
        ...(c.hashrateSource === "indexer"
          ? [
              {
                method: "GET" as const,
                path: "/api/v1/mining/hashrate?window=1w",
                description: "Hashrate series (window: 1d, 1w, 1m, 3m, 1y).",
              },
            ]
          : []),
        {
          method: "GET",
          path: "/api/v1/mining/difficulty-adjustments/1m",
          description: "Past retargets: time, height, difficulty, change.",
        },
        {
          method: "GET",
          path: "/api/v1/mining/reward-stats/{n}",
          description: "Reward stats over last N blocks.",
        },
      ],
    },
  ];
}

function ApiPage() {
  const c = useUtxoChain();
  const BASE = c.upstream;
  const groups = buildGroups(c);
  const build = c.links[0];
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 space-y-8">
      <div className="space-y-2">
        <span className="label-eyebrow">Developers</span>
        <h1 className="text-3xl font-semibold tracking-tight">Public API</h1>
        <p className="text-sm text-muted-foreground max-w-2xl">
          The {c.name} mempool node speaks an Esplora / mempool.space-compatible REST API.
          Everything is open, no key required, CORS is wide open.
        </p>
      </div>

      <div className="border border-border bg-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="label-eyebrow">Base URL</div>
          <code className="font-mono text-sm text-primary">{BASE}</code>
        </div>
        {build && (
          <a
            href={build.url}
            target="_blank"
            rel="noreferrer"
            className="text-xs text-muted-foreground hover:text-foreground underline"
          >
            {build.label} →
          </a>
        )}
      </div>

      {groups.map((g) => (
        <section key={g.title} className="space-y-3">
          <div>
            <h2 className="label-eyebrow">{g.title}</h2>
            <p className="text-xs text-muted-foreground">{g.description}</p>
            <p className="text-[10px] tracking-widest text-muted-foreground/60 font-mono uppercase mt-1">
              base · {g.base ?? BASE}
            </p>
          </div>
          <div className="border border-border bg-card divide-y divide-border">
            {g.endpoints.map((e) => (
              <div key={e.path} className="px-4 py-3 flex flex-wrap items-center gap-3">
                <span className="text-[10px] tracking-widest text-primary font-mono">
                  {e.method}
                </span>
                <a
                  href={`${g.base ?? BASE}${exampleUrl(c, e.path)}`}
                  className="font-mono text-sm hover:text-primary"
                  target="_blank"
                  rel="noreferrer"
                >
                  {e.path}
                </a>
                <span className="text-xs text-muted-foreground ml-auto">{e.description}</span>
              </div>
            ))}
          </div>
        </section>
      ))}

      <section className="space-y-2">
        <h2 className="label-eyebrow">Notes</h2>
        <ul className="text-xs text-muted-foreground list-disc pl-5 space-y-1">
          <li>Hashrate series may take a few days to fill in on a freshly-started mempool node.</li>
          <li>
            The mempool API is also proxied on this domain under{" "}
            <span className="font-mono">
              {CANONICAL_ORIGIN.replace("https://", "")}/{c.id}/api/v1/…
            </span>{" "}
            so you can point at either host.
          </li>
          <li>
            Be a good citizen: cache responses where you can. Polling intervals of 10–30 seconds are
            plenty.
          </li>
        </ul>
      </section>
    </div>
  );
}
