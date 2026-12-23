import { createFileRoute } from "@tanstack/react-router";
import { ZCU_UPSTREAM } from "@/lib/zcu/config";
const groups = [
  {
    title: "Blocks",
    description: "Read recent units and inspect a block by hash or number.",
    endpoints: [
      ["/api/v1/blocks", "Recent units; upstream currently returns 15 blocks"],
      ["/api/v1/block/{hash-or-number}", "Block header; transactions fetched separately"],
      ["/api/v1/block/{hash-or-number}/txs", "Block and transaction list (txs)"],
    ],
  },
  {
    title: "Transactions",
    description: "Inspect a known EVM transaction hash.",
    endpoints: [["/api/v1/tx/{0x-hash}", "Transaction details"]],
  },
  {
    title: "Accounts",
    description: "Balance, nonce, contract status, and paginated indexed history.",
    endpoints: [
      [
        "/api/v1/address/{0x-address}?page=2",
        "Account details and history, 25 transactions per page",
      ],
      ["/api/v1/richlist?limit=500", "Indexed supply and holders; shareBps / 100 = percent"],
    ],
  },
  {
    title: "Mempool",
    description: "Pending operations and gas-price buckets.",
    endpoints: [["/api/v1/mempool", "Pending and queued transactions"]],
  },
  {
    title: "Explorer compatibility URLs",
    description:
      "These paths are served by this explorer, not the upstream base URL. Responses use ZCU data, not Bitcoin/Iquidus formats.",
    endpoints: [
      ["/api/getblockcount", "Latest block number as text"],
      ["/api/getdifficulty", "Latest difficulty as text"],
      ["/api/getblockhash?index={number}", "Block hash as text"],
      ["/api/getblock?hash={id}", "ZCU block JSON"],
      ["/api/getrawtransaction?txid={hash}", "ZCU transaction JSON, not raw transaction hex"],
      ["/ext/getaddress/{address}?page=2", "ZCU account JSON with history"],
      ["/ext/getbalance/{address}", "Exact native ZCU balance as text"],
      ["/ext/gettx/{hash}", "ZCU transaction JSON"],
      ["/ext/getsummary", "Recent-block summary; /ext/getbasicstats is an alias"],
      ["/qr/{value}", "SVG QR code; at most 1024 UTF-8 bytes"],
      ["/info", "Redirect to these API docs"],
    ],
  },
];
export const Route = createFileRoute("/zcu/api")({
  head: () => ({
    meta: [
      { title: "ZCU API — Zero Chill Units Explorer" },
      {
        name: "description",
        content:
          "Public Zero Chill Units REST endpoints for blocks, transactions, accounts, richlist, and mempool data.",
      },
      { property: "og:title", content: "ZCU Explorer API" },
      { property: "og:description", content: "Build with public Zero Chill Units protocol data." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ApiPage,
});
function ApiPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-10">
      <header>
        <span className="label-eyebrow">Developer interface</span>
        <h1 className="text-4xl font-extrabold uppercase italic">ZCU public API</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          JSON endpoints for Zero Chill Units protocol observation. No API key is required for
          public reads.
        </p>
      </header>
      <div className="border border-primary/30 bg-primary/5 p-5">
        <div className="label-eyebrow text-primary">Base URL</div>
        <code className="mt-2 block break-all font-mono text-sm">{ZCU_UPSTREAM}</code>
        <p className="mt-2 text-xs text-muted-foreground">
          The explorer also serves these allowlisted paths on its own origin under{" "}
          <span className="font-mono">/zcu</span> (for example{" "}
          <span className="font-mono">/zcu/api/v1/blocks</span>). Public reads only: GET and
          OPTIONS. The blocks feed currently ignores limit requests and returns 15 records; richlist
          limits are honored, up to 500 available accounts.
        </p>
      </div>
      {groups.map((group) => (
        <section key={group.title} className="space-y-3">
          <div>
            <h2 className="text-xl font-bold uppercase">{group.title}</h2>
            <p className="text-xs text-muted-foreground">{group.description}</p>
          </div>
          <div className="divide-y divide-border border border-border bg-card">
            {group.endpoints.map(([path, description]) => (
              <div key={path} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <span className="font-mono text-[10px] font-bold text-primary">GET</span>
                <code className="min-w-0 break-all font-mono text-xs sm:text-sm">{path}</code>
                <span className="ml-auto text-xs text-muted-foreground">{description}</span>
              </div>
            ))}
          </div>
        </section>
      ))}
      <section className="border border-border bg-card p-5">
        <h2 className="label-eyebrow">Response discipline</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Unsupported routes return structured JSON errors. Unknown backend paths are never accepted
          as valid data, even if a website fallback returns HTTP 200.
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          Invalid requests return 400; missing records return 404. Unavailable upstream feeds return
          errors, not zero balances. Legacy supply, peer, hashrate, voting, and history-format
          methods without a supported equivalent return 501. /ext/getcurrentprice returns 503 until
          a DEX feed is connected. Indexed supply is not independently verified circulating supply.
        </p>
      </section>
    </div>
  );
}
