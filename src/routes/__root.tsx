import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRouteWithContext,
  useRouterState,
} from "@tanstack/react-router";
import { FeedError, ResourceNotFound } from "@/components/RouteFeedback";
import { ChainLogo, ChainMark, HmeLogo } from "@/components/Logo";
import { PathLink } from "@/components/PathLink";
import { SearchBar } from "@/components/SearchBar";
import { ThemeToggle } from "@/components/ThemeToggle";
import {
  CANONICAL_ORIGIN,
  CHAINS,
  CHAIN_IDS,
  UTXO_CHAINS,
  chainFromPath,
  isUtxoChainId,
  sectionFromPath,
  type ChainId,
  type ChainMeta,
} from "@/lib/chains";
import appCss from "../styles.css?url";

// Dark unless the visitor chose light. Runs before paint to avoid a flash.
const themeScript = `!function(){var d=document.documentElement;try{if(localStorage.getItem("theme")==="light"){d.classList.remove("dark")}else{d.classList.add("dark")}}catch(e){d.classList.add("dark")}}();`;

const TITLE = "Honest Money Explorer — TEXITcoin, Iskander Coin & Zero Chill Units";
const DESCRIPTION =
  "One block explorer for the honest.money chains. Search any block, transaction or address on TEXITcoin (TXC), Iskander Coin (ISK) and Zero Chill Units (ZCU).";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "Honest Money Explorer" },
      { name: "twitter:card", content: "summary" },
      { name: "theme-color", content: "#16180f" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: ResourceNotFound,
  errorComponent: FeedError,
});

function RootShell({ children }: { children: React.ReactNode }) {
  // The chain in the URL themes the whole document.
  const chain = useRouterState({ select: (s) => chainFromPath(s.location.pathname) });
  return (
    <html lang="en" className="dark" data-chain={chain ?? undefined} suppressHydrationWarning>
      <head>
        <HeadContent />
        <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <div className="flex min-h-screen flex-col text-foreground">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
        >
          Skip to content
        </a>
        <SiteHeader />
        <main id="main" className="flex-1">
          <Outlet />
        </main>
        <SiteFooter />
      </div>
    </QueryClientProvider>
  );
}

/** Same section on another chain when it exists there, else that chain's home. */
function switchPath(target: ChainMeta, section: string | null): string {
  const keep = section && target.nav.some((item) => item.section === section);
  return keep ? `/${target.id}/${section}` : `/${target.id}`;
}

const CHAIN_ACTIVE: Record<ChainId, string> = {
  txc: "border-txc text-foreground",
  isk: "border-isk text-foreground",
  zcu: "border-zcu text-foreground",
};

function ChainSwitcher({ current, section }: { current: ChainId | null; section: string | null }) {
  return (
    <nav aria-label="Chains" className="flex items-stretch gap-1">
      {CHAIN_IDS.map((id) => {
        const chain = CHAINS[id];
        const active = id === current;
        return (
          <PathLink
            key={id}
            path={active ? `/${id}` : switchPath(chain, section)}
            title={chain.name}
            aria-current={active ? "page" : undefined}
            className={`inline-flex h-9 items-center gap-1.5 border-b-2 px-2.5 font-mono text-xs font-semibold uppercase tracking-wider transition-colors sm:px-3 ${
              active
                ? `${CHAIN_ACTIVE[id]} bg-secondary`
                : "border-transparent text-muted-foreground hover:bg-secondary hover:text-foreground"
            }`}
          >
            <ChainMark chain={id} className="size-4" />
            {chain.ticker}
          </PathLink>
        );
      })}
    </nav>
  );
}

function SiteHeader() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const chainId = chainFromPath(pathname);
  const chain = chainId ? CHAINS[chainId] : null;
  const section = chainId ? sectionFromPath(pathname) : null;
  // Pages that already carry the large search box do not repeat it up here.
  const hasHeroSearch = pathname === "/" || pathname === "/search" || (chain && !section);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2">
        <Link to="/" className="shrink-0" aria-label="Honest Money Explorer: all chains">
          <HmeLogo />
        </Link>
        <div className="order-3 w-full sm:order-none sm:w-auto">
          <ChainSwitcher current={chainId} section={section} />
        </div>
        {!hasHeroSearch && (
          <div className="order-4 w-full md:order-none md:w-auto md:max-w-md md:flex-1">
            <SearchBar />
          </div>
        )}
        <div className="ml-auto">
          <ThemeToggle />
        </div>
      </div>
      {chain && (
        <div className="border-t border-border bg-card/60">
          <div className="mx-auto flex max-w-7xl items-center gap-5 px-4">
            <PathLink
              path={`/${chain.id}`}
              className="shrink-0 py-2"
              aria-label={`${chain.name} home`}
            >
              <ChainLogo chain={chain.id} />
            </PathLink>
            <nav
              aria-label={`${chain.name} sections`}
              className="-mb-px flex min-w-0 flex-1 items-center gap-1 overflow-x-auto text-sm text-muted-foreground"
            >
              <PathLink
                path={`/${chain.id}`}
                exact
                className="shrink-0 border-b-2 border-transparent px-2.5 py-3 transition-colors hover:text-foreground"
                activeClassName="!border-primary text-foreground"
              >
                Overview
              </PathLink>
              {chain.nav.map((item) => (
                <PathLink
                  key={item.section}
                  path={`/${chain.id}/${item.section}`}
                  className="shrink-0 border-b-2 border-transparent px-2.5 py-3 transition-colors hover:text-foreground"
                  activeClassName="!border-primary text-foreground"
                >
                  {item.label}
                </PathLink>
              ))}
            </nav>
          </div>
        </div>
      )}
    </header>
  );
}

function ExternalLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="hover:text-foreground">
      {children}
    </a>
  );
}

function SiteFooter() {
  const chainId = useRouterState({ select: (s) => chainFromPath(s.location.pathname) });
  const chain = chainId ? CHAINS[chainId] : null;
  const manifesto = chainId && isUtxoChainId(chainId) && UTXO_CHAINS[chainId].manifesto;

  return (
    <footer className="mt-16 border-t border-border bg-card/40">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 text-sm text-muted-foreground sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3 lg:col-span-2">
          {chain ? <ChainLogo chain={chain.id} /> : <HmeLogo />}
          <p className="max-w-md">
            {chain
              ? `${chain.tagline} ${chain.name} is part of the `
              : "One explorer for every chain in the "}
            <ExternalLink href="https://honest.money">
              <span className="text-foreground underline-offset-2 hover:underline">
                honest.money
              </span>
            </ExternalLink>{" "}
            ecosystem.
          </p>
          {chain ? (
            <p className="font-mono text-xs">
              Data from{" "}
              <ExternalLink href={chain.upstream}>
                <span className="text-foreground">{chain.upstream.replace("https://", "")}</span>
              </ExternalLink>
            </p>
          ) : (
            <p className="text-xs">
              Every figure comes from each chain's own public node and indexer. No accounts, no
              tracking, no third-party scripts.
            </p>
          )}
        </div>

        {chain ? (
          <>
            <div className="space-y-3">
              <div className="label-eyebrow">Explore {chain.ticker}</div>
              <ul className="space-y-2">
                {chain.nav.map((item) => (
                  <li key={item.section}>
                    <PathLink
                      path={`/${chain.id}/${item.section}`}
                      className="hover:text-foreground"
                    >
                      {item.label}
                    </PathLink>
                  </li>
                ))}
                <li>
                  <PathLink path={`/${chain.id}/claim`} className="hover:text-foreground">
                    Address directory
                  </PathLink>
                </li>
              </ul>
            </div>
            <div className="space-y-3">
              <div className="label-eyebrow">More</div>
              <ul className="space-y-2">
                <li>
                  <ExternalLink href={chain.site.url}>{chain.site.label}</ExternalLink>
                </li>
                {chain.links.map((link) => (
                  <li key={link.url}>
                    <ExternalLink href={link.url}>{link.label}</ExternalLink>
                  </li>
                ))}
                <li>
                  {manifesto ? (
                    <PathLink path={`/${chain.id}/manifesto`} className="hover:text-foreground">
                      Manifesto
                    </PathLink>
                  ) : (
                    <ExternalLink href="https://honest.money/manifesto">Manifesto</ExternalLink>
                  )}
                </li>
                <li>
                  <Link to="/" className="hover:text-foreground">
                    All chains
                  </Link>
                </li>
              </ul>
            </div>
          </>
        ) : (
          <>
            <div className="space-y-3">
              <div className="label-eyebrow">Chains</div>
              <ul className="space-y-2">
                {CHAIN_IDS.map((id) => (
                  <li key={id}>
                    <PathLink path={`/${id}`} className="hover:text-foreground">
                      {CHAINS[id].name}{" "}
                      <span className="font-mono text-xs">· {CHAINS[id].ticker}</span>
                    </PathLink>
                  </li>
                ))}
              </ul>
            </div>
            <div className="space-y-3">
              <div className="label-eyebrow">Ecosystem</div>
              <ul className="space-y-2">
                <li>
                  <ExternalLink href="https://honest.money">honest.money</ExternalLink>
                </li>
                <li>
                  <ExternalLink href="https://honest.money/manifesto">Manifesto</ExternalLink>
                </li>
                {CHAIN_IDS.map((id) => (
                  <li key={id}>
                    <ExternalLink href={CHAINS[id].site.url}>{CHAINS[id].site.label}</ExternalLink>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </div>
      <div className="border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 font-mono text-[11px] text-muted-foreground">
          <span>© 2026 Honest Money Explorer · {CANONICAL_ORIGIN.replace("https://", "")}</span>
          <span className="flex gap-4">
            <Link to="/privacy" className="hover:text-foreground">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-foreground">
              Terms
            </Link>
          </span>
        </div>
      </div>
    </footer>
  );
}
