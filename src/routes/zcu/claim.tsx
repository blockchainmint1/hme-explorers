import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { ZCU_ADDRESS } from "@/lib/zcu/config";
import {
  ADDRESS_LABELS,
  CATEGORY_META,
  labelsByCategory,
  type LabelCategory,
} from "@/lib/zcu/address-labels";
export const Route = createFileRoute("/zcu/claim")({
  head: () => ({
    meta: [
      { title: "ZCU Address Directory & Claims" },
      {
        name: "description",
        content: "Verified Zero Chill Units system, ecosystem, contract, and community addresses.",
      },
      { property: "og:title", content: "ZCU Address Directory" },
      {
        property: "og:description",
        content: "Discover and verify known Zero Chill Units addresses and contracts.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ClaimPage,
});
function ClaimPage() {
  const [address, setAddress] = useState("");
  const navigate = useNavigate();
  const grouped = labelsByCategory();
  const categories = (Object.keys(grouped) as LabelCategory[]).filter(
    (category) => grouped[category].length,
  );
  return (
    <div className="mx-auto max-w-6xl space-y-9 px-4 py-10">
      <header>
        <span className="label-eyebrow">Identity registry</span>
        <h1 className="text-4xl font-extrabold uppercase italic">Known addresses</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          A curated directory for public ZCU system accounts, contracts, DEX infrastructure,
          exchanges, and community identities.
        </p>
      </header>
      {ADDRESS_LABELS.length === 0 && (
        <div className="border border-primary/30 bg-primary/5 p-6">
          <div className="font-mono text-xs uppercase text-primary">Registry initialized</div>
          <p className="mt-2 text-sm text-muted-foreground">
            No addresses are labeled yet. Previous-chain labels were intentionally removed rather
            than carried onto ZCU.
          </p>
        </div>
      )}
      {categories.map((category) => (
        <section key={category} className="space-y-3">
          <h2 className="label-eyebrow">{CATEGORY_META[category].label}</h2>
          <div className="divide-y divide-border border border-border bg-card">
            {grouped[category].map((label) => (
              <div key={label.address} className="p-4">
                <div className="font-semibold">{label.name}</div>
                <p className="text-xs text-muted-foreground">{label.description}</p>
                <Link
                  to="/zcu/address/$address"
                  params={{ address: label.address }}
                  className="mt-2 block break-all font-mono text-xs text-primary"
                >
                  {label.address}
                </Link>
              </div>
            ))}
          </div>
        </section>
      ))}
      <section className="border border-border bg-card p-6">
        <div className="label-eyebrow">Inspect an address</div>
        <div className="mt-3 flex gap-2">
          <input
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            placeholder="0x…"
            className="min-w-0 flex-1 border border-input bg-background px-3 py-2 font-mono text-sm outline-none focus:border-primary"
          />
          <Button
            disabled={!ZCU_ADDRESS.test(address.trim())}
            onClick={() =>
              navigate({ to: "/zcu/address/$address", params: { address: address.trim() } })
            }
          >
            Lookup
          </Button>
        </div>
      </section>
      <section className="space-y-3">
        <h2 className="label-eyebrow">Claim an identity</h2>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Address ownership claims will use an EVM wallet signature challenge. Until the
          verification endpoint is connected, submit the address, display name, public purpose, and
          a signed message through the Zero Chill team.
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <Step
            n="01"
            title="Request challenge"
            text="A unique message is generated for the account."
          />
          <Step
            n="02"
            title="Sign in wallet"
            text="Sign without sharing a private key or seed phrase."
          />
          <Step
            n="03"
            title="Verify & publish"
            text="The signature is checked before the label goes live."
          />
        </div>
      </section>
    </div>
  );
}
function Step({ n, title, text }: { n: string; title: string; text: string }) {
  return (
    <div className="border border-border bg-card p-4">
      <div className="font-mono text-xs text-primary">STEP {n}</div>
      <h3 className="mt-2 font-bold uppercase">{title}</h3>
      <p className="mt-1 text-xs text-muted-foreground">{text}</p>
    </div>
  );
}
