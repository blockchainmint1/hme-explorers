# Engineering rules

This app is a read-only window onto three public chains. The rules below keep
it truthful and hard to abuse. Follow them when changing anything.

## Truthfulness

- Unavailable is not zero. A value that could not be fetched renders as "—" or
  an "unavailable" notice, and server functions return `null` for it. Never
  substitute 0, an empty list, or a stale default.
- Search reports a miss only for chains that answered. A chain that failed is
  listed as unavailable.
- JSON helpers reject non-JSON bodies and redirects. An HTTP 200 from a website
  fallback is not data.

## Chains

- `src/lib/chains.ts` is the only place chain-specific facts live (hosts,
  names, navigation, legacy hostnames, capabilities). Do not hard-code a chain
  name, ticker or host in a page or component.
- Route params and server-function inputs are untrusted. Validate the chain
  with `isUtxoChainId` / `assertUtxoChain` before using it. An unknown chain is
  a 404.
- Pages under `src/routes/$chain/` must work for every Bitcoin-style chain.
  Gate chain-specific pages on a registry capability (`tokens`, `manifesto`).
- Addresses decide their own chain by format (`addressPatterns`). The indexers
  accept any string as an address, so never use a lookup to pick the chain.

## Upstreams

- Supply comes from the indexer (`/api/address/_supply`). Never call
  `gettxoutsetinfo` on a node.
- Expensive or paid upstreams (node RPC, market feeds, block scans) go through
  `cached()` in `src/lib/cache.server.ts`.
- Node RPC calls have an 8 second timeout. Prefer the indexer whenever it can
  answer the same question, and fall back to it when the node is not configured.
- All upstream fetches use `redirect: "manual"` and a timeout.

## Proxies and APIs

- `/<chain>/api/v1/*` on the Bitcoin-style chains is GET-only, with one
  exception: `POST tx` (broadcast), capped at 100 KB. Paths are checked against
  a safe pattern.
- `/zcu/api/v1/*` is an allowlist of known read endpoints and parameters.
- Secrets never reach the client. Anything importing node RPC or market keys
  lives in a `*.server.ts` module and is loaded with a dynamic import inside a
  server handler.

## Pages

- Data needed for first paint is awaited in the route loader and read with
  `useSuspenseQuery`, so server and browser render the same HTML. Do not render
  the result of an un-awaited prefetch.
- Relative times render through `<TimeAgo>`; charts use stable ids (`useId`).
- No third-party scripts, styles, fonts or analytics. The content security
  policy in `src/server.ts` enforces this; fonts are self-hosted.
- Theme with the semantic tokens in `src/styles.css`. Chain looks come from
  `<html data-chain>`, not from per-chain component code.

## Before you finish

Run `bun run check`. It must pass, including the smoke test, which boots the
production server and reads live data from every chain.
