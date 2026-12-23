import { createFileRoute, notFound } from "@tanstack/react-router";
import { utxoChain } from "@/lib/use-chain";

export const Route = createFileRoute("/$chain/manifesto")({
  // Only chains that publish a manifesto have this page.
  beforeLoad: ({ params }) => {
    if (!utxoChain(params.chain).manifesto) throw notFound();
  },
  head: () => ({
    meta: [
      { title: "Manifesto — Iskander Coin" },
      {
        name: "description",
        content:
          "Why Iskander Coin exists: honest money mined by individuals, open infrastructure, and a chain anyone can verify.",
      },
      { property: "og:title", content: "Iskander Coin Manifesto" },
      {
        property: "og:description",
        content:
          "Honest money, mined by individuals. The principles behind Iskander Coin and its Omni Layer 2.",
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ManifestoPage,
});

const PRINCIPLES: { title: string; body: string }[] = [
  {
    title: "Honest money, mined by individuals",
    body: "Issuance is earned through proof of work, not granted by decree. Three-minute blocks and sub-cent fees keep the chain usable by people, not just institutions.",
  },
  {
    title: "Verify, don't trust",
    body: "Every number on this explorer comes from a public node and a public indexer. Run your own node, point it at the same API surface, and check our work.",
  },
  {
    title: "Open infrastructure",
    body: "The node, the indexer, and this explorer are independent and self-hosted. No gatekeeper sits between you and the chain, and the REST API is free for anyone to build on.",
  },
  {
    title: "Programmable on layer 2",
    body: "Omni Layer 2 token operations settle on the same chain, so assets inherit Iskander Coin's security instead of fragmenting it.",
  },
  {
    title: "Privacy by default",
    body: "We store no accounts, no wallets, and no tracking profiles. Addresses you search are never linked to you.",
  },
  {
    title: "Part of a larger ecosystem",
    body: "Iskander Coin is one piece of the honest.money ecosystem — sound money, transparent rails, and tools that stay in the hands of the people who use them.",
  },
];

function ManifestoPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 space-y-8">
      <header className="space-y-3">
        <div className="label-eyebrow">Iskander Coin</div>
        <h1 className="text-3xl font-semibold tracking-tight">Manifesto</h1>
        <p className="text-muted-foreground">
          Money should be something you can hold, send, and audit without asking permission.
          Iskander Coin is built on that idea, and this explorer exists so anyone can check that the
          idea holds.
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        {PRINCIPLES.map((p) => (
          <section
            key={p.title}
            className="rounded-md border border-border bg-card/60 p-4 space-y-1.5"
          >
            <h2 className="font-semibold tracking-tight">{p.title}</h2>
            <p className="text-sm text-muted-foreground">{p.body}</p>
          </section>
        ))}
      </div>

      <footer className="border-t border-border pt-6 text-sm text-muted-foreground">
        Learn everything about the Iskander Coin blockchain and Omni Layer 2 at{" "}
        <a
          href="https://iskandercoin.com/build"
          target="_blank"
          rel="noreferrer"
          className="text-foreground hover:text-primary font-mono"
        >
          iskandercoin.com/build
        </a>
        .
      </footer>
    </div>
  );
}
