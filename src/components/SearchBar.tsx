import { useState } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { CHAINS, type ChainId } from "@/lib/chains";
import { classifyQuery, describeQuery, MAX_QUERY_LENGTH } from "@/lib/search";
import { useChainId } from "@/lib/use-chain";

const NAMES = Object.fromEntries(Object.values(CHAINS).map((c) => [c.id, c.name])) as Record<
  ChainId,
  string
>;

/**
 * The one search box. It accepts a block height, block hash, transaction id
 * or address from any chain and hands it to /search, which finds the chain.
 * Searching from inside a chain prefers that chain when a query is ambiguous.
 */
export function SearchBar({
  size = "md",
  chain,
  autoFocus = false,
  initial = "",
}: {
  size?: "md" | "lg";
  chain?: ChainId;
  autoFocus?: boolean;
  initial?: string;
}) {
  const navigate = useNavigate();
  const current = useChainId();
  const preferred = chain ?? current ?? undefined;
  const [value, setValue] = useState(initial);
  const [touched, setTouched] = useState(false);
  const busy = useRouterState({
    select: (s) => s.isLoading && s.location.pathname === "/search",
  });

  const classified = classifyQuery(value);
  const hint = value.trim() ? describeQuery(classified, NAMES) : null;
  const invalid = touched && value.trim() !== "" && classified.kind === "unknown";

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setTouched(true);
    const q = value.trim();
    if (!q || classified.kind === "unknown") return;
    const query = classified.kind === "height" ? Number(classified.query) : classified.query;
    void navigate({ to: "/search", search: { q: query, chain: preferred } });
  }

  const lg = size === "lg";
  const height = lg ? "h-14" : "h-10";
  return (
    <form onSubmit={onSubmit} className="w-full" role="search">
      <div className="relative flex items-stretch border border-input bg-card shadow-signal transition-colors focus-within:border-primary">
        <Search
          className={`pointer-events-none absolute top-1/2 size-4 -translate-y-1/2 text-muted-foreground ${lg ? "left-4" : "left-3"}`}
          aria-hidden
        />
        <input
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setTouched(false);
          }}
          maxLength={MAX_QUERY_LENGTH}
          autoFocus={autoFocus}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
          placeholder={
            lg
              ? "Search any chain: block height, hash, transaction or address"
              : "Search all chains"
          }
          aria-label="Search all chains by block height, hash, transaction or address"
          aria-invalid={invalid || undefined}
          className={`min-w-0 flex-1 bg-transparent pr-3 font-mono outline-none placeholder:font-sans placeholder:text-sm placeholder:text-muted-foreground ${height} ${lg ? "pl-11 text-base" : "pl-9 text-sm"}`}
        />
        <button
          type="submit"
          disabled={busy}
          className={`shrink-0 bg-primary font-semibold text-primary-foreground transition hover:brightness-110 disabled:opacity-60 ${height} ${lg ? "px-6 text-base" : "px-4 text-sm"}`}
        >
          {busy ? "…" : "Search"}
        </button>
      </div>
      {lg && (
        <p
          className={`mt-2 min-h-4 font-mono text-xs ${invalid ? "text-destructive" : "text-muted-foreground"}`}
          aria-live="polite"
        >
          {invalid
            ? "That is not a block height, hash, transaction id or address on any chain here."
            : hint}
        </p>
      )}
      {!lg && invalid && (
        <p className="mt-1 font-mono text-xs text-destructive" aria-live="polite">
          Not a valid height, hash or address.
        </p>
      )}
    </form>
  );
}
