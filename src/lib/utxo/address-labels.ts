// Curated registries of well-known addresses, one per UTXO chain. Edit this
// file to add, remove, or update labels — no backend required.
// Signature-verified user-submitted claims can layer on top of this later.

import type { UtxoChainId } from "../chains";

export type LabelCategory =
  | "system"
  | "team"
  | "exchange"
  | "pool"
  | "community"
  | "burn"
  | "other";

export interface AddressLabel {
  address: string;
  name: string;
  category: LabelCategory;
  description: string;
  url?: string;
  verified?: boolean; // set true when we've confirmed ownership
}

// NOTE to maintainers: only list addresses whose role is public knowledge and
// confirmed. The old ISK explorer shipped two placeholder entries ("replace
// with the real address"); they are intentionally not carried over.
export const ADDRESS_LABELS: Record<UtxoChainId, AddressLabel[]> = {
  txc: [],
  isk: [],
};

export function labelFor(chain: UtxoChainId, address: string): AddressLabel | undefined {
  return ADDRESS_LABELS[chain].find((l) => l.address === address);
}

export function labelsByCategory(chain: UtxoChainId): Record<LabelCategory, AddressLabel[]> {
  const out = {
    system: [],
    team: [],
    exchange: [],
    pool: [],
    community: [],
    burn: [],
    other: [],
  } as Record<LabelCategory, AddressLabel[]>;
  for (const l of ADDRESS_LABELS[chain]) out[l.category].push(l);
  return out;
}

export const CATEGORY_META: Record<LabelCategory, { label: string; description: string }> = {
  system: {
    label: "System",
    description: "Protocol-level addresses used by the chain itself.",
  },
  team: {
    label: "Team & Foundation",
    description: "Addresses controlled by the project team or Foundation.",
  },
  exchange: {
    label: "Exchanges",
    description: "Known hot/cold wallets used by exchanges.",
  },
  pool: {
    label: "Mining pools",
    description: "Pool payout addresses.",
  },
  community: {
    label: "Community",
    description: "Charities, grants, and community-run addresses.",
  },
  burn: {
    label: "Burn",
    description: "Unspendable addresses used to remove coins from supply.",
  },
  other: {
    label: "Other",
    description: "Miscellaneous verified addresses.",
  },
};
