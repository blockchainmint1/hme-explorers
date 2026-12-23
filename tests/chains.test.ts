import { describe, expect, test } from "bun:test";
import {
  CHAINS,
  CHAIN_IDS,
  UTXO_CHAINS,
  assertUtxoChain,
  chainFromPath,
  isChainId,
  sectionFromPath,
} from "../src/lib/chains";

describe("chain registry", () => {
  test("every chain is complete and uses https upstreams", () => {
    for (const id of CHAIN_IDS) {
      const c = CHAINS[id];
      expect(c.id).toBe(id);
      expect(c.upstream).toMatch(/^https:\/\/[a-z0-9.-]+$/);
      expect(c.legacyHosts.length).toBeGreaterThan(0);
      expect(c.nav.length).toBeGreaterThan(0);
    }
  });
  test("legacy hosts are unique across chains", () => {
    const hosts = CHAIN_IDS.flatMap((id) => CHAINS[id].legacyHosts);
    expect(new Set(hosts).size).toBe(hosts.length);
  });
  test("address formats never overlap between UTXO chains", () => {
    for (const [id, c] of Object.entries(UTXO_CHAINS)) {
      expect(c.addressPatterns.some((p) => p.test(c.examples.address))).toBe(true);
      for (const [other, o] of Object.entries(UTXO_CHAINS)) {
        if (other === id) continue;
        expect(o.addressPatterns.some((p) => p.test(c.examples.address))).toBe(false);
      }
    }
  });
  test("token pages are only advertised where tokens are indexed", () => {
    for (const c of Object.values(UTXO_CHAINS)) {
      expect(c.nav.some((n) => n.section === "tokens")).toBe(c.tokens);
    }
  });
  test("untrusted chain input is validated", () => {
    expect(isChainId("zcu")).toBe(true);
    expect(isChainId("btc")).toBe(false);
    expect(() => assertUtxoChain("zcu")).toThrow();
    expect(() => assertUtxoChain("__proto__")).toThrow();
    expect(assertUtxoChain("isk")).toBe("isk");
  });
  test("paths resolve to chain and section", () => {
    expect(chainFromPath("/txc/block/abc")).toBe("txc");
    expect(chainFromPath("/ZCU")).toBe("zcu");
    expect(chainFromPath("/search")).toBeNull();
    expect(sectionFromPath("/isk/mempool")).toBe("mempool");
    expect(sectionFromPath("/isk")).toBeNull();
  });
});
