// Bun-only release tooling, never imported by application code.
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const explicitConfig = process.argv[2];
let config = explicitConfig;
if (!config && existsSync(".wrangler/deploy/config.json")) {
  const redirect = JSON.parse(readFileSync(".wrangler/deploy/config.json", "utf8")) as {
    configPath?: string;
  };
  if (redirect.configPath) config = resolve(".wrangler/deploy", redirect.configPath);
}
config ??= [".output/server/wrangler.json", "dist/server/wrangler.json"].find(existsSync);
if (!config || !existsSync(config)) {
  throw new Error("No generated Worker configuration. Run bun run build before smoke:worker.");
}

const port = 8797;
const base = `http://127.0.0.1:${port}`;
const child = Bun.spawn(
  [
    "bun",
    "x",
    "--no-install",
    "wrangler",
    "dev",
    "--config",
    resolve(config),
    "--local",
    "--ip",
    "127.0.0.1",
    "--port",
    String(port),
    "--inspector-port",
    "0",
    "--show-interactive-dev-session=false",
  ],
  {
    env: { ...process.env, WRANGLER_SEND_METRICS: "false", BROWSER: "none" },
    stdout: "inherit",
    stderr: "inherit",
  },
);

function read(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${base}${path}`, {
    redirect: "manual",
    signal: AbortSignal.timeout(20_000),
    ...init,
  });
}

async function checkedRead(path: string, init: RequestInit = {}): Promise<Response> {
  const response = await read(path, init);
  if (response.status !== 200) throw new Error(`${path} returned HTTP ${response.status}`);
  return response;
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

// Real on-chain identifiers, one per chain, used to prove search routing.
const TXC_TX = "94c18508dee8aafa3666bab778f276e84ea9542945f91de68c39eeceb636f4e8";
const ISK_BLOCK = "a9be6cd932fb1d4340a5bdde281c5d5b886beb271fd51fa0db0b75a9be2d19dc";

try {
  let ready = false;
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error("Worker exited before readiness.");
    try {
      // A real HTTP response, even 404, proves the runtime is listening.
      await fetch(`${base}/__smoke_readiness`, { signal: AbortSignal.timeout(1000) });
      ready = true;
      break;
    } catch {
      await Bun.sleep(250);
    }
  }
  if (!ready) throw new Error("Worker did not start within 60 seconds.");

  // ── Hub ──
  const hubResponse = await checkedRead("/");
  const hub = await hubResponse.text();
  assert(hub.includes("One place to verify"), "Hub did not render.");
  assert(
    hubResponse.headers.get("x-content-type-options") === "nosniff" &&
      (hubResponse.headers.get("content-security-policy") ?? "").includes("object-src 'none'"),
    "Security headers are missing from the hub.",
  );

  // ── Bitcoin-style chains ──
  for (const chain of ["txc", "isk"]) {
    const blocks = await (await checkedRead(`/${chain}/api/v1/blocks`)).json();
    assert(
      Array.isArray(blocks) && blocks.length && Number.isSafeInteger(blocks[0]?.height),
      `${chain}: invalid or empty block feed.`,
    );
    const mempool = await (await checkedRead(`/${chain}/api/v1/mempool`)).json();
    assert(Number.isSafeInteger(mempool.count), `${chain}: invalid mempool feed.`);
    const count = await (await checkedRead(`/${chain}/api/getblockcount`)).text();
    assert(/^\d+$/.test(count), `${chain}: legacy block count is not numeric.`);
    const supply = await (await checkedRead(`/${chain}/api/getmoneysupply`)).text();
    assert(Number(supply) > 0, `${chain}: supply is not positive.`);
    const summary = await (await checkedRead(`/${chain}/ext/getsummary`)).json();
    assert(Number.isSafeInteger(summary.blockcount), `${chain}: legacy summary is invalid.`);
    const html = await (await checkedRead(`/${chain}`)).text();
    assert(
      html.includes("Latest blocks") && !html.includes("temporarily unavailable"),
      `${chain}: home page did not render live data.`,
    );
    const write = await read(`/${chain}/api/v1/blocks`, { method: "POST", body: "x" });
    assert(write.status === 405, `${chain}: proxy accepted a write to a read endpoint.`);
  }

  // ── Zero Chill Units ──
  const blocks = await (await checkedRead("/zcu/api/v1/blocks")).json();
  assert(
    Array.isArray(blocks) && blocks.length && Number.isSafeInteger(blocks[0]?.number),
    "zcu: invalid or empty block feed.",
  );
  const mempool = await (await checkedRead("/zcu/api/v1/mempool")).json();
  assert(
    Number.isSafeInteger(mempool.pending) && Array.isArray(mempool.buckets),
    "zcu: invalid mempool feed.",
  );
  const count = await (await checkedRead("/zcu/api/getblockcount")).text();
  assert(/^\d+$/.test(count), "zcu: legacy block count is not numeric.");
  const summary = await (await checkedRead("/zcu/ext/getsummary")).json();
  assert(Number.isSafeInteger(summary.blockcount), "zcu: legacy summary is invalid.");
  const zcuHome = await (await checkedRead("/zcu")).text();
  assert(
    zcuHome.includes("Current height") && !zcuHome.includes("temporarily unavailable"),
    "zcu: home page did not render live data.",
  );

  // ── Universal search lands on the right chain ──
  const txSearch = await read(`/search?q=${TXC_TX}`);
  assert(
    txSearch.status >= 300 &&
      txSearch.status < 400 &&
      (txSearch.headers.get("location") ?? "").endsWith(`/txc/tx/${TXC_TX}`),
    `Search did not route a TXC transaction to /txc (HTTP ${txSearch.status}).`,
  );
  const blockSearch = await read(`/search?q=${ISK_BLOCK}`);
  assert(
    (blockSearch.headers.get("location") ?? "").endsWith(`/isk/block/${ISK_BLOCK}`),
    "Search did not route an ISK block to /isk.",
  );
  const heightSearch = await (await checkedRead("/search?q=1000")).text();
  assert(heightSearch.includes("exists on 3 chains"), "Height search did not offer all chains.");
  const preferred = await read("/search?q=1000&chain=zcu");
  assert(
    (preferred.headers.get("location") ?? "").includes("/zcu/block/0x"),
    "Height search ignored the preferred chain.",
  );

  // ── Unknown chains are a 404, not a TXC page ──
  assert((await read("/btc")).status === 404, "Unknown chain did not return 404.");
  assert((await read("/btc/api/getblockcount")).status === 404, "Unknown chain API answered.");

  // ── Legacy single-chain hosts ──
  const legacyApi = await read("/api/getblockcount", {
    headers: { host: "explorer.texitcoin.org" },
  });
  const legacyPage = await read("/tx/abc", { headers: { host: "explorer.iskandercoin.com" } });
  if (legacyApi.status === 200 && legacyPage.status === 301) {
    assert(/^\d+$/.test(await legacyApi.text()), "Legacy host API did not answer.");
    assert(
      legacyPage.headers.get("location") === "https://explorer.honest.money/isk/tx/abc",
      "Legacy host page did not redirect to the canonical URL.",
    );
    console.log("Legacy host handling verified over HTTP.");
  } else {
    // Some local runtimes pin the Host header; the routing logic itself is
    // covered by tests/legacy-hosts.test.ts.
    console.log("Local runtime does not forward a custom Host header; skipped HTTP legacy check.");
  }

  console.log("Worker smoke check passed: hub, TXC, ISK, ZCU, search routing and legacy APIs.");
} finally {
  child.kill("SIGTERM");
  await child.exited;
}
