import { createFileRoute, redirect } from "@tanstack/react-router";
import { ChainLink } from "@/components/HashLink";
import { ChainMark } from "@/components/Logo";
import { SearchBar } from "@/components/SearchBar";
import { TimeAgo } from "@/components/TimeAgo";
import { CHAINS, isChainId, type ChainId } from "@/lib/chains";
import { resolveSearch } from "@/lib/search.functions";
import {
  directHit,
  hitPath,
  MAX_QUERY_LENGTH,
  type SearchHit,
  type SearchResult,
} from "@/lib/search";

// The router keeps numbers as numbers in the URL (?q=250000), so a height
// stays a number here; everything else is a string.
type SearchParams = { q?: string | number; chain?: ChainId };

function cleanQuery(value: unknown): string | number | undefined {
  if (typeof value === "number")
    return Number.isSafeInteger(value) && value >= 0 ? value : undefined;
  if (typeof value !== "string") return undefined;
  return value.trim().slice(0, MAX_QUERY_LENGTH) || undefined;
}

export const Route = createFileRoute("/search")({
  validateSearch: (search: Record<string, unknown>): SearchParams => ({
    q: cleanQuery(search.q),
    chain: isChainId(search.chain) ? search.chain : undefined,
  }),
  loaderDeps: ({ search }) => ({ q: search.q, chain: search.chain }),
  loader: async ({ deps }): Promise<SearchResult | null> => {
    if (deps.q == null) return null;
    const result = await resolveSearch({ data: { q: String(deps.q) } });
    // One answer, or one answer on the chain the visitor came from: go there.
    const hit = directHit(result, deps.chain);
    // hitPath builds a concrete path ("/txc/tx/<id>"), which the router
    // resolves like any typed route.
    if (hit) throw redirect({ to: hitPath(hit) as "/", replace: true });
    return result;
  },
  head: () => ({
    meta: [{ title: "Search — Honest Money Explorer" }, { name: "robots", content: "noindex" }],
  }),
  component: SearchPage,
});

const TYPE_LABEL: Record<SearchHit["type"], string> = {
  block: "Block",
  tx: "Transaction",
  address: "Address",
};

function SearchPage() {
  const result = Route.useLoaderData();
  const search = Route.useSearch();
  const q = search.q == null ? undefined : String(search.q);

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-12">
      <header className="space-y-4">
        <span className="label-eyebrow">Search all chains</span>
        <SearchBar size="lg" initial={q ?? ""} autoFocus={!q} key={q ?? ""} />
      </header>

      {!result ? (
        <Examples />
      ) : result.hits.length > 0 ? (
        <section className="space-y-3">
          <h1 className="text-xl font-semibold tracking-tight">
            {result.kind === "height"
              ? `Block ${Number(result.query).toLocaleString("en-US")} exists on ${result.hits.length} chains`
              : `Found on ${result.hits.length} chains`}
          </h1>
          <p className="text-sm text-muted-foreground">Pick the one you meant.</p>
          <ul className="divide-y divide-border border border-border bg-card">
            {result.hits.map((hit) => (
              <li key={`${hit.chain}-${hit.type}-${hit.id}`}>
                <ChainLink
                  chain={hit.chain}
                  kind={hit.type}
                  id={hit.id}
                  className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-4 hover:bg-secondary/60"
                >
                  <span className="inline-flex w-44 items-center gap-2.5">
                    <ChainMark chain={hit.chain} className="size-6" />
                    <span>
                      <span className="block text-sm font-semibold">{CHAINS[hit.chain].name}</span>
                      <span className="label-eyebrow">
                        {TYPE_LABEL[hit.type]}
                        {hit.height != null && ` · ${hit.height.toLocaleString("en-US")}`}
                      </span>
                    </span>
                  </span>
                  <span className="min-w-0 flex-1 break-all font-mono text-xs text-muted-foreground">
                    {hit.id}
                  </span>
                  {hit.time != null && (
                    <span className="text-xs text-muted-foreground">
                      <TimeAgo unix={hit.time} />
                    </span>
                  )}
                </ChainLink>
              </li>
            ))}
          </ul>
          <Unavailable chains={result.unavailable} />
        </section>
      ) : (
        <section className="space-y-3">
          <h1 className="text-xl font-semibold tracking-tight">
            {result.kind === "unknown" ? "That does not look like a chain identifier" : "No match"}
          </h1>
          <p className="break-all font-mono text-sm text-muted-foreground">{result.query}</p>
          <p className="text-sm text-muted-foreground">
            {result.kind === "unknown"
              ? "Search takes a block height, a 64-character block or transaction hash, or an address."
              : result.kind === "height"
                ? "No chain has reached that block height yet."
                : "No block or transaction with that hash was found on TEXITcoin, Iskander Coin or Zero Chill Units. A transaction broadcast moments ago can take a few seconds to appear."}
          </p>
          <Unavailable chains={result.unavailable} />
          <Examples />
        </section>
      )}
    </div>
  );
}

function Unavailable({ chains }: { chains: ChainId[] }) {
  if (!chains.length) return null;
  return (
    <p className="border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm">
      Could not check {chains.map((id) => CHAINS[id].name).join(" or ")} just now, so a match there
      cannot be ruled out. Try again in a minute.
    </p>
  );
}

function Examples() {
  const rows: [string, string][] = [
    ["Block height", "250000"],
    ["Block or transaction hash", "64 hex characters, with or without 0x"],
    ["TEXITcoin address", "T… or txc1…"],
    ["Iskander Coin address", "K… or isk1…"],
    ["Zero Chill Units address", "0x… (40 hex characters)"],
  ];
  return (
    <section className="space-y-3">
      <h2 className="label-eyebrow">What you can search</h2>
      <dl className="divide-y divide-border border border-border bg-card text-sm">
        {rows.map(([label, example]) => (
          <div key={label} className="flex flex-wrap justify-between gap-x-6 gap-y-1 px-4 py-3">
            <dt>{label}</dt>
            <dd className="font-mono text-xs text-muted-foreground">{example}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
