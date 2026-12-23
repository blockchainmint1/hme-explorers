import { describe, expect, test } from "bun:test";
import { classifyQuery, directHit, hitPath, type SearchResult } from "../src/lib/search";
import { ISK, TXC } from "../src/lib/chains";

const hex64 = "ab".repeat(32);

describe("classifyQuery", () => {
  test("a height is searched on every chain", () => {
    expect(classifyQuery(" 250000 ")).toEqual({
      kind: "height",
      query: "250000",
      chains: ["txc", "isk", "zcu"],
    });
    expect(classifyQuery("#1,234,567").query).toBe("1234567");
    expect(classifyQuery("0").kind).toBe("height");
  });
  test("absurdly long numbers are not heights", () => {
    expect(classifyQuery("1234567890").kind).toBe("unknown");
    expect(classifyQuery("007").kind).toBe("unknown");
  });
  test("0x identifiers are ZCU only", () => {
    expect(classifyQuery(`0x${"a".repeat(40)}`)).toMatchObject({
      kind: "address",
      chains: ["zcu"],
    });
    expect(classifyQuery(`0x${hex64}`)).toMatchObject({ kind: "hash", chains: ["zcu"] });
  });
  test("a bare hash is checked on all chains and lowercased", () => {
    expect(classifyQuery(hex64.toUpperCase())).toEqual({
      kind: "hash",
      query: hex64,
      chains: ["txc", "isk", "zcu"],
    });
  });
  test("addresses resolve to their chain by format", () => {
    expect(classifyQuery(TXC.examples.address)).toMatchObject({ kind: "address", chains: ["txc"] });
    expect(classifyQuery(ISK.examples.address)).toMatchObject({ kind: "address", chains: ["isk"] });
    expect(classifyQuery("txc1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx").chains).toEqual(["txc"]);
    expect(classifyQuery("isk1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx").chains).toEqual(["isk"]);
  });
  test("junk is rejected before any network call", () => {
    for (const q of ["", "   ", "hello", "../etc/passwd", "<script>", "0x123", "x".repeat(500)]) {
      expect(classifyQuery(q)).toMatchObject({ kind: "unknown", chains: [] });
    }
  });
});

describe("directHit", () => {
  const block = (chain: "txc" | "isk" | "zcu") => ({ chain, type: "block" as const, id: hex64 });
  const result = (hits: SearchResult["hits"], unavailable: SearchResult["unavailable"] = []) =>
    ({ query: "1", kind: "height", hits, unavailable }) satisfies SearchResult;

  test("a single hit goes straight there", () => {
    expect(directHit(result([block("isk")]))).toEqual(block("isk"));
  });
  test("several hits need a choice unless one is on the preferred chain", () => {
    const r = result([block("txc"), block("isk"), block("zcu")]);
    expect(directHit(r)).toBeNull();
    expect(directHit(r, "isk")).toEqual(block("isk"));
  });
  test("no hits is no redirect", () => {
    expect(directHit(result([]), "txc")).toBeNull();
  });
  test("paths are chain-prefixed", () => {
    expect(hitPath({ chain: "zcu", type: "tx", id: "0xabc" })).toBe("/zcu/tx/0xabc");
    expect(hitPath({ chain: "txc", type: "address", id: "Tabc" })).toBe("/txc/address/Tabc");
  });
});
