import { ZCU } from "../chains";

/** Public ZCU data source shared by the client, documentation, and proxies. */
export const ZCU_UPSTREAM = ZCU.upstream;

export const ZCU_ADDRESS = /^0x[0-9a-fA-F]{40}$/;
export const ZCU_HASH = /^0x[0-9a-fA-F]{64}$/;
export const ZCU_BLOCK_ID = /^(?:0|[1-9][0-9]{0,15}|0x[0-9a-fA-F]{64})$/;

export function parsePage(value: unknown): number {
  const page = Number(value ?? 1);
  return Number.isSafeInteger(page) && page >= 1 && page <= 1_000_000 ? page : 1;
}

/** Keep bare address URLs bare while retaining validated, shareable history pages. */
export function addressSearch(search: { page?: unknown }): { page?: number } {
  return search.page == null ? {} : { page: parsePage(search.page) };
}

/** Allow only known read endpoints and their documented bounded parameters. */
export function validatedApiPath(path: string, search: URLSearchParams): string | null {
  if (path.length > 200 || /[%\\.]/.test(path)) return null;
  const parts = path.split("/");
  const [kind, id, suffix] = parts;
  const valid =
    (parts.length === 1 && ["blocks", "mempool", "richlist"].includes(kind ?? "")) ||
    (kind === "block" &&
      ZCU_BLOCK_ID.test(id ?? "") &&
      (parts.length === 2 || (parts.length === 3 && suffix === "txs"))) ||
    (parts.length === 2 && kind === "tx" && ZCU_HASH.test(id ?? "")) ||
    (parts.length === 2 && kind === "address" && ZCU_ADDRESS.test(id ?? ""));
  if (!valid) return null;
  const allowed =
    kind === "blocks" || kind === "richlist" ? "limit" : kind === "address" ? "page" : null;
  const query = new URLSearchParams();
  for (const [key, value] of search) {
    if (key !== allowed || query.has(key) || !/^[1-9][0-9]*$/.test(value)) return null;
    const number = Number(value);
    const maximum = key === "limit" ? (kind === "richlist" ? 500 : 100) : 1_000_000;
    if (!Number.isSafeInteger(number) || number > maximum) return null;
    query.set(key, value);
  }
  return `/api/v1/${path}${query.size ? `?${query}` : ""}`;
}
