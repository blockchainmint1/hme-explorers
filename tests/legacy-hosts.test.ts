import { describe, expect, test } from "bun:test";
import { legacyAction, legacyChainForHost } from "../src/lib/legacy-hosts";

const act = (host: string, path: string, search = "", method = "GET") =>
  legacyAction(host, path, search, method);

describe("legacy single-chain hosts", () => {
  test("hosts map to their chain", () => {
    expect(legacyChainForHost("explorer.texitcoin.org")).toBe("txc");
    expect(legacyChainForHost("EXPLORER.ISKANDERCOIN.COM:443")).toBe("isk");
    expect(legacyChainForHost("explorer2.iskandercoin.com")).toBe("isk");
    expect(legacyChainForHost("explorer.zerochill.com")).toBe("zcu");
    expect(legacyChainForHost("explorer.honest.money")).toBeNull();
    expect(legacyChainForHost("localhost:8787")).toBeNull();
    expect(legacyChainForHost(null)).toBeNull();
  });

  test("the canonical host is never touched", () => {
    expect(act("explorer.honest.money", "/txc/block/abc")).toEqual({ type: "pass" });
    expect(act("explorer.honest.money", "/api/getblockcount")).toEqual({ type: "pass" });
  });

  test("API paths keep answering on the old host", () => {
    expect(act("explorer.texitcoin.org", "/api/getblockcount")).toEqual({
      type: "rewrite",
      pathname: "/txc/api/getblockcount",
    });
    expect(act("explorer.iskandercoin.com", "/api/v1/blocks/tip/height")).toEqual({
      type: "rewrite",
      pathname: "/isk/api/v1/blocks/tip/height",
    });
    expect(act("explorer.zerochill.com", "/ext/getsummary")).toEqual({
      type: "rewrite",
      pathname: "/zcu/ext/getsummary",
    });
    expect(act("explorer.texitcoin.org", "/qr/Tabc")).toEqual({
      type: "rewrite",
      pathname: "/txc/qr/Tabc",
    });
    // Transaction broadcast is a POST and must be rewritten, not redirected.
    expect(act("explorer.texitcoin.org", "/api/v1/tx", "", "POST")).toEqual({
      type: "rewrite",
      pathname: "/txc/api/v1/tx",
    });
  });

  test("pages move permanently to the canonical URL, keeping path and query", () => {
    expect(act("explorer.texitcoin.org", "/")).toEqual({
      type: "redirect",
      location: "https://explorer.honest.money/txc",
    });
    expect(act("explorer.iskandercoin.com", "/tx/abc")).toEqual({
      type: "redirect",
      location: "https://explorer.honest.money/isk/tx/abc",
    });
    expect(act("explorer.zerochill.com", "/address/0xabc", "?page=2")).toEqual({
      type: "redirect",
      location: "https://explorer.honest.money/zcu/address/0xabc?page=2",
    });
    // The API docs page is a page, not an API call.
    expect(act("explorer.texitcoin.org", "/api")).toEqual({
      type: "redirect",
      location: "https://explorer.honest.money/txc/api",
    });
  });

  test("site-wide and already-prefixed paths are not double-prefixed", () => {
    expect(act("explorer.texitcoin.org", "/privacy")).toEqual({
      type: "redirect",
      location: "https://explorer.honest.money/privacy",
    });
    expect(act("explorer.texitcoin.org", "/isk/mempool")).toEqual({
      type: "redirect",
      location: "https://explorer.honest.money/isk/mempool",
    });
    expect(act("explorer.texitcoin.org", "/txc/api/getblockcount")).toEqual({ type: "pass" });
  });

  test("static files and non-GET page requests pass through", () => {
    expect(act("explorer.texitcoin.org", "/assets/index-abc.js")).toEqual({ type: "pass" });
    expect(act("explorer.texitcoin.org", "/favicon.svg")).toEqual({ type: "pass" });
    expect(act("explorer.texitcoin.org", "/mempool", "", "POST")).toEqual({ type: "pass" });
  });
});
