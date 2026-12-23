import { describe, test, expect, afterEach, mock } from "bun:test";
import {
  normalizeRichlist,
  richlistDistribution,
  normalizeBlockTransactions,
  minerName,
  transactionStatus,
  exactZcuAmount,
  api,
  formatGwei,
} from "../src/lib/zcu/api";
import { validatedApiPath, parsePage, addressSearch } from "../src/lib/zcu/config";
import { requestJson, proxyRead, ApiUnavailableError } from "../src/lib/zcu/http";
import { loadResource } from "../src/lib/zcu/loading";

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});
const address = `0x${"a".repeat(40)}`;
const hash = `0x${"b".repeat(64)}`;
const wei = 10n ** 18n;

describe("real ZCU response normalization", () => {
  test("holders and shareBps produce real richlist rows and percentages", () => {
    const data = normalizeRichlist({
      indexedSupply: String(100n * wei),
      holders: [{ address, balance: String(24n * wei), shareBps: 2419 }],
    });
    expect(data.entries[0]?.percentage).toBe(24.19);
    expect(data.indexedSupply).toBe(String(100n * wei));
  });
  test("distribution uses balances, top 100, next 400, and authoritative indexed supply", () => {
    const entries = Array.from({ length: 500 }, (_, i) => ({
      address: `account-${i}`,
      balance: String(wei),
    }));
    expect(richlistDistribution({ entries, indexedSupply: String(1000n * wei) })).toEqual({
      top100: 10,
      next400: 40,
      rest: 50,
    });
  });
  test("impossible percentages and missing supply are never displayed", () => {
    expect(
      richlistDistribution({
        entries: [{ address, balance: String(211n * wei) }],
        indexedSupply: String(100n * wei),
      }),
    ).toBeNull();
    expect(richlistDistribution({ entries: [] })).toBeNull();
  });
  test("txs response is used for a block transaction list", () => {
    expect(normalizeBlockTransactions({ txs: [{ hash }] })[0]?.hash).toBe(hash);
    expect(() => normalizeBlockTransactions({})).toThrow();
  });
  test("actual honest.money pool tag is recognized", () => {
    const encoded =
      "0x" +
      Array.from("/honest.money/")
        .map((c) => c.charCodeAt(0).toString(16))
        .join("");
    expect(minerName(encoded)).toBe("honest.money");
  });
  test("confirmed execution status is success or failure, never raw 1 or 0", () => {
    expect(transactionStatus({ status: 1, blockNumber: 68472 })).toBe("Success");
    expect(transactionStatus({ status: 0, blockNumber: 68472 })).toBe("Failed");
    expect(transactionStatus({})).toBe("Pending");
  });
  test("wei balance conversion retains all 18 decimals and rejects malformed balances", () => {
    expect(exactZcuAmount("1000000000000000001")).toBe("1.000000000000000001");
    expect(() => exactZcuAmount("invalid")).toThrow();
  });
  test("nonzero base fees do not round to zero", () => {
    expect(formatGwei("7")).toBe("0.000000007 Gwei");
  });
});

describe("safe public reads and resource errors", () => {
  test("bare account links do not add a default page parameter", () => {
    expect(addressSearch({})).toEqual({});
    expect(addressSearch({ page: null })).toEqual({});
  });
  test("explicit account history pages remain validated and shareable", () => {
    expect(addressSearch({ page: "2" })).toEqual({ page: 2 });
    expect(addressSearch({ page: "invalid" })).toEqual({ page: 1 });
  });
  test("public reads use the Worker-compatible manual redirect mode", async () => {
    globalThis.fetch = mock(async (_input, init) => {
      if (init?.redirect !== "manual") throw new TypeError("Invalid redirect value");
      return Response.json({ height: 68485 });
    });
    expect(await requestJson("https://mempool.zerochill.com/api/v1/blocks")).toEqual({
      height: 68485,
    });
  });
  test("redirects are rejected even when their body is valid JSON", async () => {
    let calls = 0;
    globalThis.fetch = mock(async () => {
      calls += 1;
      return new Response('{"height":1}', {
        status: 302,
        headers: { "content-type": "application/json", location: "https://example.com" },
      });
    });
    await expect(requestJson("https://mempool.zerochill.com/api/v1/blocks")).rejects.toMatchObject({
      status: 502,
      message: "The ZCU data source returned an unexpected redirect.",
    });
    expect(calls).toBe(1);
  });
  test("account query sends the requested history page", async () => {
    let url = "";
    globalThis.fetch = mock(async (input) => {
      url = String(input);
      return Response.json({ address });
    });
    await api.address(address, 2);
    expect(url).toEndWith(`/api/v1/address/${address}?page=2`);
    expect(parsePage(-1)).toBe(1);
  });
  test("richlist requests all 500 instead of the default 100", async () => {
    let url = "";
    globalThis.fetch = mock(async (input) => {
      url = String(input);
      return Response.json({ indexedSupply: "1", holders: [] });
    });
    await api.richlist();
    expect(url).toEndWith("/api/v1/richlist?limit=500");
  });
  test("only known endpoint patterns and bounded query parameters are allowed", () => {
    expect(validatedApiPath(`block/${hash}/txs`, new URLSearchParams())).toBe(
      `/api/v1/block/${hash}/txs`,
    );
    expect(validatedApiPath("richlist", new URLSearchParams("limit=500"))).toBe(
      "/api/v1/richlist?limit=500",
    );
    expect(validatedApiPath("blocks", new URLSearchParams("limit=101"))).toBeNull();
    expect(validatedApiPath("richlist", new URLSearchParams("limit=501"))).toBeNull();
    expect(validatedApiPath(`address/${address}`, new URLSearchParams("page=0"))).toBeNull();
    expect(validatedApiPath("blocks", new URLSearchParams("unknown=1"))).toBeNull();
    expect(validatedApiPath("blocks", new URLSearchParams("limit=1&limit=2"))).toBeNull();
  });
  test("path escape and encoded traversal never reach the upstream", async () => {
    let called = false;
    globalThis.fetch = mock(async () => {
      called = true;
      return Response.json({});
    });
    for (const path of [
      "../admin",
      "%2e%2e/admin",
      "block/../../admin",
      "https://example.com",
      "blocks/extra",
    ]) {
      expect((await proxyRead(path, new URLSearchParams())).status).toBe(400);
    }
    expect(called).toBe(false);
  });
  test("HTML and malformed JSON are errors, not data", async () => {
    globalThis.fetch = mock(
      async () => new Response("<html/>", { headers: { "content-type": "text/html" } }),
    );
    expect((await proxyRead("blocks", new URLSearchParams())).status).toBe(502);
    globalThis.fetch = mock(
      async () => new Response("not json", { headers: { "content-type": "application/json" } }),
    );
    await expect(requestJson("https://mempool.zerochill.com/api/v1/blocks")).rejects.toBeInstanceOf(
      ApiUnavailableError,
    );
  });
  test("400 and 404 are translated to not-found, but outages stay errors", async () => {
    for (const status of [400, 404]) {
      try {
        await loadResource(async () => {
          throw new ApiUnavailableError("Missing", status);
        });
        throw new Error("Expected not found");
      } catch (error) {
        expect(error).toMatchObject({ isNotFound: true });
      }
    }
    await expect(
      loadResource(async () => {
        throw new ApiUnavailableError("Outage", 503);
      }),
    ).rejects.toBeInstanceOf(ApiUnavailableError);
  });
});
