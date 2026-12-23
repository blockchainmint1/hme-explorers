import { cached } from "../cache.server";
import { UTXO_CHAINS, type UtxoChainId } from "../chains";

// Circulating supply from the mempool indexer (fast lookup). Cached 5 min.
// Never runs the node's full UTXO scan on a visitor request.
export function getSupply(chain: UtxoChainId): Promise<number | null> {
  return cached(`${chain}:supply`, 5 * 60_000, async () => {
    const res = await fetch(`${UTXO_CHAINS[chain].upstream}/api/address/_supply`, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`supply ${res.status}`);
    const j = (await res.json()) as { circulating?: number; circulating_sats?: number };
    if (typeof j.circulating === "number" && j.circulating > 0) return j.circulating;
    if (typeof j.circulating_sats === "number" && j.circulating_sats > 0)
      return j.circulating_sats / 1e8;
    throw new Error("supply missing");
  }).catch(() => null);
}

// "[2001:db8::1]:8333" or "1.2.3.4:8333" → { host, port }
export function splitHostPort(addr: string): { host: string; port: string } {
  const i = addr.lastIndexOf(":");
  if (i <= 0 || (addr.indexOf(":") !== i && !addr.startsWith("["))) return { host: addr, port: "" };
  return { host: addr.slice(0, i).replace(/^\[|\]$/g, ""), port: addr.slice(i + 1) };
}
