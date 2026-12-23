import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useChain } from "@/lib/use-chain";

function BackLinks() {
  const chain = useChain();
  return (
    <div className="flex flex-wrap justify-center gap-3 text-sm">
      {chain && (
        <a
          href={`/${chain.id}`}
          className="border border-border bg-card px-4 py-2 font-medium hover:border-primary"
        >
          {chain.name} explorer
        </a>
      )}
      <Link
        to="/"
        className="border border-border bg-card px-4 py-2 font-medium hover:border-primary"
      >
        All chains
      </Link>
    </div>
  );
}

/** 404 for a record or page. `what` names the missing thing ("block"). */
export function ResourceNotFound({ what }: { what?: string; data?: unknown }) {
  const chain = useChain();
  const where = chain ? `on ${chain.name}` : "here";
  return (
    <div className="mx-auto max-w-xl space-y-4 px-4 py-20 text-center">
      <div className="label-eyebrow text-primary">404 · Not found</div>
      <h1 className="text-3xl font-semibold tracking-tight">
        {what ? `No such ${what} ${where}` : "Nothing at this address"}
      </h1>
      <p className="text-sm text-muted-foreground">
        {what
          ? `That ${what} is invalid or does not exist ${where}. It may belong to another chain: search again and every chain is checked.`
          : "That page does not exist. Search for a block, transaction or address, or pick a chain."}
      </p>
      <BackLinks />
    </div>
  );
}

/** Error boundary: the data source failed. Never present this as zeros. */
export function FeedError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  const chain = useChain();
  return (
    <div className="mx-auto max-w-xl space-y-4 px-4 py-20 text-center">
      <div className="label-eyebrow text-destructive">Data unavailable</div>
      <h1 className="text-3xl font-semibold tracking-tight">
        {chain ? `${chain.name} data is temporarily unavailable` : "This page could not load"}
      </h1>
      <p className="text-sm text-muted-foreground">
        The data source could not complete this request. Unavailable data is not a zero balance or
        an empty queue. Nothing on chain has changed.
      </p>
      <div className="flex flex-wrap justify-center gap-3 text-sm">
        <button
          type="button"
          className="bg-primary px-4 py-2 font-semibold text-primary-foreground hover:brightness-110"
          onClick={async () => {
            await router.invalidate();
            reset();
          }}
        >
          Try again
        </button>
        <Link
          to="/"
          className="border border-border bg-card px-4 py-2 font-medium hover:border-primary"
        >
          All chains
        </Link>
      </div>
    </div>
  );
}
