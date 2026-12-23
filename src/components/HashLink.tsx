import { Link } from "@tanstack/react-router";
import { Check, Copy } from "lucide-react";
import { useState } from "react";
import type { ChainId } from "@/lib/chains";
import { shortHash } from "@/lib/format";
import { useChainId } from "@/lib/use-chain";

type Kind = "block" | "tx" | "address";

/**
 * Link to a block, transaction or address. The chain defaults to the one the
 * current page belongs to; pass `chain` on cross-chain pages (hub, search).
 */
export function HashLink({
  hash,
  kind,
  chain,
  full = false,
  head,
  tail,
  className = "",
}: {
  hash: string;
  kind: Kind;
  chain?: ChainId;
  full?: boolean;
  head?: number;
  tail?: number;
  className?: string;
}) {
  const current = useChainId();
  const target = chain ?? current ?? "txc";
  const label = full ? hash : shortHash(hash, head ?? 8, tail ?? 8);
  const cls = `break-all font-mono text-primary hover:underline ${className}`;
  return (
    <span className="group inline-flex min-w-0 items-center gap-1.5">
      <ChainLink chain={target} kind={kind} id={hash} className={cls}>
        {label}
      </ChainLink>
      <CopyButton text={hash} />
    </span>
  );
}

/** Typed link to a record on any chain. */
export function ChainLink({
  chain,
  kind,
  id,
  className,
  children,
}: {
  chain: ChainId;
  kind: Kind;
  id: string;
  className?: string;
  children: React.ReactNode;
}) {
  if (chain === "zcu") {
    return kind === "block" ? (
      <Link to="/zcu/block/$hash" params={{ hash: id }} className={className}>
        {children}
      </Link>
    ) : kind === "tx" ? (
      <Link to="/zcu/tx/$txid" params={{ txid: id }} className={className}>
        {children}
      </Link>
    ) : (
      <Link to="/zcu/address/$address" params={{ address: id }} className={className}>
        {children}
      </Link>
    );
  }
  return kind === "block" ? (
    <Link to="/$chain/block/$hash" params={{ chain, hash: id }} className={className}>
      {children}
    </Link>
  ) : kind === "tx" ? (
    <Link to="/$chain/tx/$txid" params={{ chain, txid: id }} className={className}>
      {children}
    </Link>
  ) : (
    <Link to="/$chain/address/$address" params={{ chain, address: id }} className={className}>
      {children}
    </Link>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }
  return (
    <button
      type="button"
      onClick={copy}
      className="shrink-0 text-muted-foreground opacity-0 transition-opacity hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
      title="Copy"
      aria-label={copied ? "Copied" : "Copy to clipboard"}
    >
      {copied ? <Check size={12} /> : <Copy size={12} />}
    </button>
  );
}
