# Honest Money Explorer

One block explorer for the three honest.money chains, served from
`https://explorer.honest.money`.

| Path   | Chain                  | Style         | Data source                    |
| ------ | ---------------------- | ------------- | ------------------------------ |
| `/txc` | TEXITcoin (TXC)        | Bitcoin-style | `api.mempool.texitcoin.org`    |
| `/isk` | Iskander Coin (ISK)    | Bitcoin-style | `api.mempool.iskandercoin.com` |
| `/zcu` | Zero Chill Units (ZCU) | EVM           | `mempool.zerochill.com`        |

`/` is the hub: a single search box, a live card per chain, and a merged feed
of the latest blocks across all three.

It replaces the three separate explorers (`txc-explorer`, `isk-explorer`,
`zcu-explorer`).

## One search for every chain

Paste a block height, block hash, transaction id or address anywhere. `/search`
works out where it belongs:

- `0x…` identifiers are ZCU. `T…`/`txc1…` addresses are TXC. `K…`/`isk1…`
  addresses are ISK. These go straight to the right page with no lookup.
- A bare 64-character hash is checked on all three chains at once.
- A block height exists on every chain. Searching from inside a chain goes to
  that chain's block; searching from the hub offers all three.
- If a chain cannot be reached, the result says so. "Not found" is only
  reported for chains that actually answered.

Links without a chain (`/tx/<id>`, `/block/<id>`, `/address/<id>`) run through
the same search.

## How it is put together

- **`src/lib/chains.ts`** is the one registry of chains: names, upstream hosts,
  navigation, legacy hostnames, capabilities. To point a chain at a different
  backend, change its `upstream` there.
- **`src/routes/$chain/*`** is one set of pages for the Bitcoin-style chains.
  `/txc/...` and `/isk/...` share every page; the chain comes from the URL.
- **`src/routes/zcu/*`** holds the EVM pages. Static `/zcu` routes take
  precedence over the dynamic `$chain` segment.
- **`src/styles.css`** defines one set of design tokens. `<html data-chain>`
  swaps their values, so each chain keeps its own look on shared components.
- **`src/server.ts`** adds security headers and handles the legacy hostnames.

Each chain also exposes its machine-readable surface under its prefix:

| Path                    | What                                                |
| ----------------------- | --------------------------------------------------- |
| `/<chain>/api/v1/*`     | Same-origin proxy to the chain's indexer            |
| `/<chain>/api/<method>` | Legacy Iquidus-style API (`getblockcount`, …)       |
| `/<chain>/ext/*`        | Legacy Iquidus-style extended API (`getsummary`, …) |
| `/<chain>/qr/<value>`   | SVG QR code                                         |

## Legacy domains

When the old explorer domains are pointed at this app:

| Host                                                      | Chain |
| --------------------------------------------------------- | ----- |
| `explorer.texitcoin.org`                                  | TXC   |
| `explorer.iskandercoin.com`, `explorer2.iskandercoin.com` | ISK   |
| `explorer.zerochill.com`                                  | ZCU   |

- **API paths keep working in place.** `explorer.texitcoin.org/api/getblockcount`
  is answered as `/txc/api/getblockcount`, with no redirect, so wallets, pools
  and listings that call the old hosts are unaffected. The same holds for
  `/api/v1/*`, `/ext/*` and `/qr/*`.
- **Pages redirect permanently** to the canonical URL, keeping path and query:
  `explorer.iskandercoin.com/tx/<id>` → `explorer.honest.money/isk/tx/<id>`.

The rules live in `src/lib/legacy-hosts.ts` and are covered by tests.

## Configuration

Everything works without configuration except the values that only a chain's
own node or a paid market feed can provide. Those show "—" or an "unavailable"
notice until configured; they never show zero.

| Environment variable                                  | Used for                                        |
| ----------------------------------------------------- | ----------------------------------------------- |
| `TXC_RPC_ADDRESS`, `TXC_RPC_USER`, `TXC_RPC_PASSWORD` | TEXITcoin node: peer list, connection count     |
| `ISK_RPC_ADDRESS`, `ISK_RPC_USER`, `ISK_RPC_PASSWORD` | Iskander Coin node: peer list, connection count |
| `CMC_API`                                             | CoinMarketCap key for TXC market data           |
| `PORT`, `HOST`                                        | Listen address (default `3000`, all interfaces) |

`*_RPC_ADDRESS` is the node's JSON-RPC URL. Note that the old ISK explorer
read its node from `TXC_RPC_*`; here each chain has its own prefix.

Block height, difficulty, hashrate and supply fall back to the indexer when a
node is not configured, so only peers and connection count depend on it.

`.env.example` lists them all.

## Develop

```bash
bun install
```

```bash
bun run dev
```

```bash
bun run check
```

`check` runs typecheck, lint, unit tests, a production build, and a smoke test
that boots the production server and verifies live reads, search routing and
legacy hosts on every chain. The steps are also available individually:
`typecheck`, `lint`, `test`, `build`, `smoke`.

## Deploy

The app builds to a plain Node server (Node 20 or newer). Bun is only needed to
install and build.

```bash
bun install --frozen-lockfile
```

```bash
bun run build
```

```bash
PORT=3000 node .output/server/index.mjs
```

`.output/` is self-contained: it can be built elsewhere and copied to the box
on its own.

`deploy/` has what the server needs around it:

- `hme-explorers.service`: a systemd unit that runs the server on
  `127.0.0.1:3000` and reads secrets from `/etc/hme-explorers.env`.
- `nginx.conf`: a site for `explorer.honest.money` and the legacy hostnames,
  proxying to that port. It passes the original `Host` header through, which
  is how the app tells a legacy domain from the canonical one.

To move a legacy domain over, point its DNS at the box and make sure its name
is in the nginx `server_name` list with a certificate. Nothing in the app
needs to change.
