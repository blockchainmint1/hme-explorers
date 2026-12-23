import { zcuLogoUrl } from "@/assets/zcu-logo-inline";
import { CHAINS, type ChainId } from "@/lib/chains";

/** Honest Money mark: three bars, one per chain, in one block. */
export function HmeMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="3" className="fill-foreground" />
      <rect x="7" y="8" width="18" height="3.5" className="fill-background" />
      <rect x="7" y="14.25" width="18" height="3.5" className="fill-primary" />
      <rect x="7" y="20.5" width="18" height="3.5" className="fill-background" />
    </svg>
  );
}

export function HmeLogo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <HmeMark className="size-7 shrink-0" />
      <span className="leading-none">
        <span className="block font-display text-[15px] font-semibold uppercase tracking-wide text-foreground">
          honest<span className="text-primary">.</span>money
        </span>
        <span className="mt-1 block font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
          Explorer
        </span>
      </span>
    </span>
  );
}

const CHAIN_TEXT: Record<ChainId, string> = {
  txc: "text-txc",
  isk: "text-isk",
  zcu: "text-zcu",
};

/** A chain's own mark, in its own color wherever it is shown. */
export function ChainMark({ chain, className = "" }: { chain: ChainId; className?: string }) {
  if (chain === "zcu") {
    return (
      <span
        className={`inline-flex shrink-0 overflow-hidden rounded-sm border border-zcu/40 bg-secondary ${className}`}
      >
        <img
          src={zcuLogoUrl}
          alt=""
          width={96}
          height={96}
          className="h-full w-full object-cover object-center"
        />
      </span>
    );
  }
  // Four-point star shared by the two Scrypt sister chains.
  return (
    <svg
      viewBox="0 0 32 32"
      className={`shrink-0 ${CHAIN_TEXT[chain]} ${className}`}
      fill="none"
      aria-hidden
    >
      <path d="M16 2 L20 13 L30 16 L20 19 L16 30 L12 19 L2 16 L12 13 Z" fill="currentColor" />
      <path
        d="M16 9 L17.6 14.4 L23 16 L17.6 17.6 L16 23 L14.4 17.6 L9 16 L14.4 14.4 Z"
        className="fill-background"
        opacity="0.85"
      />
    </svg>
  );
}

export function ChainLogo({ chain, className = "" }: { chain: ChainId; className?: string }) {
  if (chain === "zcu") {
    return (
      <span className={`inline-flex items-center gap-2.5 ${className}`}>
        <ChainMark chain="zcu" className="size-8" />
        <span className="leading-none uppercase italic">
          <span className="block font-display text-sm font-extrabold text-foreground">
            Zero Chill
          </span>
          <span className="mt-0.5 block font-mono text-[9px] not-italic text-zcu">Units · ZCU</span>
        </span>
      </span>
    );
  }
  const [first, second] = chain === "txc" ? ["TEXIT", "coin"] : ["Iskander", "Coin"];
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <ChainMark chain={chain} className="size-6" />
      <span className="text-base font-semibold leading-none tracking-tight">
        <span className="text-foreground">{first}</span>
        <span className={CHAIN_TEXT[chain]}>{second}</span>
      </span>
    </span>
  );
}

export function chainTextClass(chain: ChainId): string {
  return CHAIN_TEXT[chain];
}

export function chainName(chain: ChainId): string {
  return CHAINS[chain].name;
}
