import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms — Honest Money Explorer" },
      { name: "description", content: "Terms of use for the Honest Money Explorer." },
      { property: "og:title", content: "Honest Money Explorer — Terms" },
    ],
  }),
  component: TermsPage,
});

function H({ children }: { children: React.ReactNode }) {
  return <h2 className="pt-2 text-base font-semibold text-foreground">{children}</h2>;
}

function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-12">
      <div className="space-y-2">
        <span className="label-eyebrow">Legal</span>
        <h1 className="text-3xl font-semibold tracking-tight">Terms</h1>
        <p className="text-xs text-muted-foreground">Last updated: December 23, 2026</p>
      </div>

      <div className="space-y-4 text-sm leading-relaxed text-muted-foreground">
        <p>
          Honest Money Explorer is provided as-is, for informational purposes. It surfaces public,
          on-chain data for TEXITcoin, Iskander Coin and Zero Chill Units.
        </p>

        <H>Not financial advice</H>
        <p>
          Nothing on this site is investment, financial, legal, or tax advice. Prices, liquidity and
          supply numbers are pulled from public APIs and may be delayed, incomplete, wrong, or
          unavailable. Do your own research.
        </p>

        <H>No warranty</H>
        <p>
          The service is provided "as is" without warranty of any kind. We don't guarantee uptime,
          completeness or accuracy, or that data shown here matches what your wallet sees. Your own
          node or wallet is the authority: verify anything important against it.
        </p>

        <H>Acceptable use</H>
        <p>
          Don't hammer the API, and don't try to overload or disrupt the explorer or the services
          behind it. If you need a lot of data, cache responses or run your own node. We reserve the
          right to rate-limit or block abusive clients.
        </p>

        <H>Trademarks</H>
        <p>
          "TEXITcoin", "TXC", "Iskander Coin", "ISK", "Zero Chill™", "Zero Chill Units" and their
          associated names, artwork and marks belong to their respective owners. Third-party names
          remain the property of their owners.
        </p>
      </div>
    </div>
  );
}
