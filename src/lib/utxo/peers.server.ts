import type { NetworkPeer } from "./chain.functions";
import type { RpcPeer } from "./rpc.server";
import { splitHostPort } from "./supply.server";

// RPC getpeerinfo → the old Iquidus peer shape. Country lookup lived on the
// retired explorer boxes; we surface an "Unknown" placeholder so downstream
// renderers don't crash on missing keys.
export function peerRows(peers: RpcPeer[]): NetworkPeer[] {
  return peers.map((p) => {
    const { host, port } = splitHostPort(p.addr ?? "");
    return {
      createdAt: p.conntime ? new Date(p.conntime * 1000).toISOString() : new Date().toISOString(),
      address: host || p.addr || "",
      port,
      protocol: String(p.version ?? ""),
      version: p.subver ?? "",
      country: "Unknown",
      country_code: "",
    };
  });
}
