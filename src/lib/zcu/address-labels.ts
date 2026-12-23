export type LabelCategory =
  | "system"
  | "team"
  | "exchange"
  | "dex"
  | "contract"
  | "community"
  | "burn"
  | "other";

export interface AddressLabel {
  address: string;
  name: string;
  category: LabelCategory;
  description: string;
  url?: string;
  verified?: boolean;
}

// Add only publicly documented ZCU accounts and contracts. No inherited labels.
export const ADDRESS_LABELS: AddressLabel[] = [];

const BY_ADDRESS = new Map(
  ADDRESS_LABELS.map((label) => [label.address.toLowerCase(), label] as const),
);

export function labelFor(address: string): AddressLabel | undefined {
  return BY_ADDRESS.get(address.toLowerCase());
}

export function labelsByCategory(): Record<LabelCategory, AddressLabel[]> {
  const groups = {
    system: [],
    team: [],
    exchange: [],
    dex: [],
    contract: [],
    community: [],
    burn: [],
    other: [],
  } as Record<LabelCategory, AddressLabel[]>;
  for (const label of ADDRESS_LABELS) groups[label.category].push(label);
  return groups;
}

export const CATEGORY_META: Record<LabelCategory, { label: string; description: string }> = {
  system: { label: "System", description: "Protocol-level ZCU accounts." },
  team: { label: "Team", description: "Publicly verified Zero Chill ecosystem accounts." },
  exchange: { label: "Exchanges", description: "Known custodial exchange accounts." },
  dex: { label: "DEX", description: "Decentralized exchange routers, pools, and vaults." },
  contract: {
    label: "Contracts",
    description: "Verified applications and infrastructure contracts.",
  },
  community: { label: "Community", description: "Community-run accounts and initiatives." },
  burn: { label: "Burn", description: "Known inaccessible or burn accounts." },
  other: { label: "Other", description: "Other verified ZCU identities." },
};
