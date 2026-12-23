import { CANONICAL_ORIGIN, CHAINS, CHAIN_IDS, type ChainId } from "./chains";

// The old single-chain explorers (explorer.texitcoin.org and friends) point
// at this app. Their API surfaces keep answering on the old host, so nothing
// integrated against them breaks; their pages move to the canonical URL.

const HOST_TO_CHAIN = new Map<string, ChainId>(
  CHAIN_IDS.flatMap((id) => CHAINS[id].legacyHosts.map((host) => [host, id] as const)),
);

export function legacyChainForHost(host: string | null | undefined): ChainId | null {
  if (!host) return null;
  return HOST_TO_CHAIN.get(host.toLowerCase().replace(/:\d+$/, "")) ?? null;
}

/** Machine-facing paths that must keep answering on a legacy host. */
const API_PATH = /^\/(?:api|ext|qr)\//;
/** Paths that exist once for the whole site, not per chain. */
const SITE_WIDE = new Set(["/privacy", "/terms", "/search"]);
/** Build output and static files, served as they are on any host. */
const STATIC_PATH = /^\/(?:assets|_build|_server|_serverFn)\/|^\/[^/]+\.[a-z0-9]{2,5}$/i;

export type LegacyAction =
  | { type: "pass" }
  | { type: "rewrite"; pathname: string }
  | { type: "redirect"; location: string };

/**
 * What to do with a request that arrived on `host`:
 *  - canonical or unknown host: pass through untouched
 *  - legacy host, API path:     answer in place from /<chain>/...
 *  - legacy host, page:         permanent redirect to the canonical URL
 */
export function legacyAction(
  host: string | null | undefined,
  pathname: string,
  search: string,
  method: string,
): LegacyAction {
  const chain = legacyChainForHost(host);
  if (!chain) return { type: "pass" };
  if (STATIC_PATH.test(pathname)) return { type: "pass" };

  // Already chain-prefixed (someone pasted a canonical path onto the old host).
  const first = pathname.split("/")[1]?.toLowerCase();
  const prefixed = CHAIN_IDS.includes(first as ChainId);

  if (API_PATH.test(pathname)) return { type: "rewrite", pathname: `/${chain}${pathname}` };
  if (prefixed && API_PATH.test(pathname.slice(first.length + 1))) return { type: "pass" };

  // Only navigations move; never redirect a write.
  if (method !== "GET" && method !== "HEAD") return { type: "pass" };

  const target =
    prefixed || SITE_WIDE.has(pathname)
      ? pathname
      : pathname === "/"
        ? `/${chain}`
        : `/${chain}${pathname}`;
  return { type: "redirect", location: `${CANONICAL_ORIGIN}${target}${search}` };
}
