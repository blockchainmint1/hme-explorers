import { createFileRoute } from "@tanstack/react-router";
import { CHAINS, CHAIN_IDS } from "@/lib/chains";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy — Honest Money Explorer" },
      {
        name: "description",
        content:
          "No accounts, no tracking, no third-party scripts. How the Honest Money Explorer handles data.",
      },
      { property: "og:title", content: "Honest Money Explorer — Privacy" },
    ],
  }),
  component: PrivacyPage,
});

function H({ children }: { children: React.ReactNode }) {
  return <h2 className="pt-2 text-base font-semibold text-foreground">{children}</h2>;
}

function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-12">
      <div className="space-y-2">
        <span className="label-eyebrow">Legal</span>
        <h1 className="text-3xl font-semibold tracking-tight">Privacy</h1>
        <p className="text-xs text-muted-foreground">Last updated: December 23, 2026</p>
      </div>

      <div className="space-y-4 text-sm leading-relaxed text-muted-foreground">
        <p>
          Honest Money Explorer reads public blockchain data for TEXITcoin, Iskander Coin and Zero
          Chill Units and shows it to you. We don't run accounts, we don't run ads, and we don't set
          tracking cookies.
        </p>

        <H>What we collect</H>
        <p>
          When you load this site, our hosting provider records standard request logs: IP address,
          user-agent, timestamp and the URL you requested. These logs are used to keep the site
          online and to investigate abuse. We don't sell or share them.
        </p>

        <H>Where the data comes from</H>
        <p>Chain data is fetched from each chain's own public indexer:</p>
        <ul className="list-disc space-y-1 pl-5">
          {CHAIN_IDS.map((id) => (
            <li key={id}>
              {CHAINS[id].name}:{" "}
              <span className="font-mono">{CHAINS[id].upstream.replace("https://", "")}</span>
            </li>
          ))}
        </ul>
        <p>
          Peer and connection figures for TEXITcoin and Iskander Coin come from our own nodes. USD
          market data for TEXITcoin comes from CoinMarketCap, with CoinGecko as a backup and as the
          source for the exchange list. Market data for Iskander Coin comes from BitMart. These
          requests are made by our server, so those providers never see your browser.
        </p>
        <p>
          When you search for a block height, transaction id or address, that query is sent to the
          indexers above to fetch the answer, and may appear in their logs. A hash or height that
          could belong to more than one chain is checked against each of them.
        </p>

        <H>Cookies, storage and fonts</H>
        <p>
          No cookies and no analytics scripts. Fonts are served from this site, not from a font
          service. The only thing stored in your browser is your light or dark theme choice, so the
          site remembers it next visit. It is not used to identify you.
        </p>

        <H>Questions</H>
        <p>
          For anything else, reach out via{" "}
          <a
            href="https://honest.money"
            className="text-primary hover:underline"
            target="_blank"
            rel="noreferrer"
          >
            honest.money
          </a>
          .
        </p>
      </div>
    </div>
  );
}
