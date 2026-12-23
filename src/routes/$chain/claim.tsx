import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  ADDRESS_LABELS,
  CATEGORY_META,
  labelsByCategory,
  type LabelCategory,
} from "@/lib/utxo/address-labels";
import { useUtxoChain, utxoChain } from "@/lib/use-chain";

export const Route = createFileRoute("/$chain/claim")({
  head: ({ params }) => {
    const c = utxoChain(params.chain);
    return {
      meta: [
        { title: `Address Directory — ${c.ticker} Explorer` },
        {
          name: "description",
          content: `Directory of known ${c.name} addresses — system, team, exchange, and community wallets — plus how to claim your own.`,
        },
        { property: "og:title", content: `${c.name} Address Directory` },
      ],
    };
  },
  component: ClaimPage,
});

function ClaimPage() {
  const c = useUtxoChain();
  const chain = c.id;
  const [address, setAddress] = useState("");
  const grouped = labelsByCategory(chain);
  const categories = (Object.keys(grouped) as LabelCategory[]).filter(
    (cat) => grouped[cat].length > 0,
  );

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 space-y-10">
      <div className="space-y-2">
        <span className="label-eyebrow">Directory</span>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">Known addresses</h1>
        <p className="text-muted-foreground text-sm max-w-2xl">
          Publicly labeled {c.name} addresses — protocol wallets, team reserves, exchanges, and
          pools. Every address links through to its full history on the explorer.
        </p>
      </div>

      <section className="space-y-6">
        {ADDRESS_LABELS[chain].length === 0 && (
          <div className="border border-border bg-card p-6 text-sm text-muted-foreground">
            No addresses labeled yet.
          </div>
        )}
        {categories.map((cat) => (
          <div key={cat} className="space-y-3">
            <div>
              <h2 className="text-lg font-semibold">{CATEGORY_META[cat].label}</h2>
              <p className="text-xs text-muted-foreground">{CATEGORY_META[cat].description}</p>
            </div>
            <div className="border border-border bg-card divide-y divide-border">
              {grouped[cat].map((l) => (
                <div
                  key={l.address}
                  className="px-4 py-4 flex flex-col sm:flex-row sm:items-center gap-3"
                >
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm">{l.name}</span>
                      {l.verified && (
                        <span className="text-[10px] tracking-wider uppercase font-mono px-1.5 py-0.5 bg-primary/10 text-primary rounded">
                          verified
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground max-w-xl">
                      {l.description}
                      {l.url && (
                        <>
                          {" "}
                          <a
                            href={l.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-primary hover:underline"
                          >
                            link ↗
                          </a>
                        </>
                      )}
                    </p>
                    <Link
                      to="/$chain/address/$address"
                      params={{ chain, address: l.address }}
                      className="block font-mono text-xs text-primary/90 hover:underline break-all"
                    >
                      {l.address}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>

      <section className="border border-border bg-card p-6 space-y-4">
        <div className="space-y-1">
          <span className="label-eyebrow">Look up an address</span>
          <p className="text-xs text-muted-foreground">
            Paste any {c.name} address to see its balance and history.
          </p>
        </div>
        <form className="flex gap-2" onSubmit={(e) => e.preventDefault()}>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder={`Enter ${c.ticker} address...`}
            className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />
          <Link
            to="/$chain/address/$address"
            params={{ chain, address: address.trim() || "_" }}
            className="inline-flex items-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 shrink-0"
          >
            Lookup
          </Link>
        </form>
      </section>

      <section className="space-y-3">
        <h2 className="label-eyebrow">Claim your address</h2>
        <p className="text-sm text-muted-foreground max-w-2xl">
          Own a {c.name} address and want it labeled here? Message-signature verification is on the
          roadmap. For now, reach out at{" "}
          <a
            href={c.site.url}
            target="_blank"
            rel="noreferrer"
            className="text-primary hover:underline"
          >
            {c.site.label}
          </a>{" "}
          with your address, a display name, and a signed message proving ownership.
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <StepCard
            step="1"
            title="Generate message"
            desc="We'll give you a unique verification message tied to your address."
          />
          <StepCard
            step="2"
            title="Sign with wallet"
            desc={`Use Sign Message in the ${c.name} wallet to sign it with your private key.`}
          />
          <StepCard
            step="3"
            title="We verify & publish"
            desc="We validate the signature and add you to the directory."
          />
        </div>
      </section>
    </div>
  );
}

function StepCard({ step, title, desc }: { step: string; title: string; desc: string }) {
  return (
    <div className="border border-border bg-card p-4 space-y-2">
      <span className="text-xs font-mono text-primary">Step {step}</span>
      <h3 className="text-sm font-semibold">{title}</h3>
      <p className="text-xs text-muted-foreground">{desc}</p>
    </div>
  );
}
