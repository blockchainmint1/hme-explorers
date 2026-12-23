import { loadResource } from "@/lib/zcu/loading";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate, type SearchSchemaInput } from "@tanstack/react-router";
import { QRCodeSVG } from "qrcode.react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FeedError, ResourceNotFound } from "@/components/RouteFeedback";
import { TransactionTable } from "@/components/TransactionTable";
import { addressQO, formatZcu, shortHash } from "@/lib/zcu/api";
import { addressSearch, parsePage } from "@/lib/zcu/config";
import { CATEGORY_META, labelFor } from "@/lib/zcu/address-labels";

export const Route = createFileRoute("/zcu/address/$address")({
  head: ({ params }) => ({
    meta: [
      { title: `Address ${shortHash(params.address, 8, 6)} — ZCU Explorer` },
      { name: "description", content: `Zero Chill Units account ${params.address}.` },
      { property: "og:title", content: `ZCU address ${shortHash(params.address, 8, 6)}` },
      {
        property: "og:description",
        content: "Inspect ZCU balance, nonce, contract status, and indexed activity.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  validateSearch: (search: SearchSchemaInput & { page?: unknown }) => addressSearch(search),
  loaderDeps: ({ search }) => ({ page: search.page ?? 1 }),
  loader: ({ params, location, context }) =>
    loadResource(() =>
      context.queryClient.ensureQueryData(
        addressQO(params.address, parsePage(new URLSearchParams(location.searchStr).get("page"))),
      ),
    ),
  errorComponent: FeedError,
  notFoundComponent: ResourceNotFound,
  component: AddressPage,
});
function AddressPage() {
  const { address } = Route.useParams();
  const page = Route.useSearch().page ?? 1;
  const navigate = useNavigate();
  const { data: account } = useSuspenseQuery(addressQO(address, page));
  const label = labelFor(address);
  const history = account.history;
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10">
      <header className="space-y-3">
        <span className="label-eyebrow">{account.isContract ? "Contract" : "Account"}</span>
        <h1 className="break-all font-mono text-xl font-bold text-primary">{account.address}</h1>
        {label && (
          <div className="border border-primary/30 bg-primary/5 p-3">
            <span className="font-mono text-[10px] uppercase text-primary">
              {CATEGORY_META[label.category].label} · verified identity
            </span>
            <div className="mt-1 font-semibold">{label.name}</div>
            <p className="text-xs text-muted-foreground">{label.description}</p>
          </div>
        )}
      </header>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="flex items-center justify-center border border-border bg-card p-4">
          <QRCodeSVG value={address} size={128} bgColor="transparent" fgColor="currentColor" />
        </div>
        <Field label="Balance">{formatZcu(account.balance, 8)}</Field>
        <Field label="Nonce">{account.nonce.toLocaleString()}</Field>
        <Field label="Account type">
          {account.isContract ? "Smart contract" : "Externally owned"}
        </Field>
        <Field label="Code size">{account.codeSize.toLocaleString()} bytes</Field>
      </div>
      <section className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="label-eyebrow">Account activity</h2>
          <span className="font-mono text-[10px] text-muted-foreground">
            {history.available
              ? `${history.total.toLocaleString()} indexed operations`
              : "History unavailable"}
          </span>
        </div>
        {history.available ? (
          history.transactions.length ? (
            <TransactionTable transactions={history.transactions} account={address} />
          ) : (
            <p className="border border-border p-6 text-sm text-muted-foreground">
              No indexed transactions on this page.
            </p>
          )
        ) : (
          <p className="border border-border p-6 text-sm text-muted-foreground">
            Transaction history is unavailable. Balance, nonce, and contract details are reported
            separately.
          </p>
        )}
        {history.available && (
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono text-xs text-muted-foreground">
              Page {history.page} / {Math.max(1, history.totalPages)}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                aria-label="Previous account page"
                disabled={page <= 1}
                onClick={() =>
                  navigate({
                    to: "/zcu/address/$address",
                    params: { address },
                    search: { page: page - 1 },
                  })
                }
              >
                <ChevronLeft />
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                aria-label="Next account page"
                disabled={page >= history.totalPages}
                onClick={() =>
                  navigate({
                    to: "/zcu/address/$address",
                    params: { address },
                    search: { page: page + 1 },
                  })
                }
              >
                Next
                <ChevronRight />
              </Button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border border-border bg-card p-4">
      <div className="label-eyebrow">{label}</div>
      <div className="mt-2 break-words font-mono text-sm">{children}</div>
    </div>
  );
}
