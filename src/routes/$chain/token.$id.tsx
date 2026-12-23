import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { tokenQO } from "@/lib/utxo/queries";
import { useUtxoChain, utxoChain } from "@/lib/use-chain";
import { HashLink } from "@/components/HashLink";

export const Route = createFileRoute("/$chain/token/$id")({
  beforeLoad: ({ params }) => {
    if (!utxoChain(params.chain).tokens || !/^[0-9]{1,10}$/.test(params.id)) throw notFound();
  },
  head: ({ params }) => {
    const c = utxoChain(params.chain);
    return {
      meta: [
        { title: `Token #${params.id} — ${c.ticker} Explorer` },
        {
          name: "description",
          content: `Omni-Layer token #${params.id} on ${c.name} — details and top holders.`,
        },
      ],
    };
  },
  component: TokenPage,
});

function TokenPage() {
  const c = useUtxoChain();
  const chain = c.id;
  const { id } = Route.useParams();
  const numId = Number(id);
  const { data, error } = useQuery({
    ...tokenQO(chain, numId),
    retry: false,
    refetchInterval: false,
  });

  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 space-y-4">
        <span className="label-eyebrow">Token</span>
        <h1 className="text-2xl font-semibold">Token #{id}</h1>
        <div className="border border-border bg-card p-6 text-sm text-muted-foreground">
          Couldn't load this token — it may not exist, or the token scanner hasn't reached its
          creation block yet.
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 text-sm text-muted-foreground">
        Loading token…
      </div>
    );
  }

  const p = data.property;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 space-y-8">
      <div className="space-y-2">
        <span className="label-eyebrow">Omni-Layer token</span>
        <h1 className="text-2xl font-semibold">
          {p.name || `Token #${p.id}`}
          <span className="ml-3 font-mono text-sm text-muted-foreground">#{p.id}</span>
        </h1>
        {(p.category || p.subcategory) && (
          <p className="text-sm text-muted-foreground">
            {p.category}
            {p.subcategory ? ` / ${p.subcategory}` : ""}
          </p>
        )}
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Field label="Holders">{data.holders.toLocaleString()}</Field>
        <Field label="Created at block">#{p.height.toLocaleString()}</Field>
        <Field label="Divisible">{p.divisible ? "Yes" : "No"}</Field>
        <Field label="Type">
          {p.managed ? "Managed" : "Fixed supply"}
          {p.ecosystem === 2 ? " · Test ecosystem" : ""}
        </Field>
      </div>

      <div className="border border-border bg-card p-4 space-y-2 text-sm">
        <div className="flex flex-wrap gap-x-2 gap-y-1">
          <span className="label-eyebrow w-full">Issuer</span>
          <HashLink hash={p.issuer} kind="address" head={16} tail={12} />
        </div>
        <div className="flex flex-wrap gap-x-2 gap-y-1">
          <span className="label-eyebrow w-full">Creation tx</span>
          <HashLink hash={p.create_txid} kind="tx" head={16} tail={12} />
        </div>
        {p.data && <p className="text-xs text-muted-foreground">{p.data}</p>}
        {p.url && (
          <a
            href={p.url}
            target="_blank"
            rel="noreferrer"
            className="text-xs text-primary hover:underline"
          >
            {p.url} ↗
          </a>
        )}
      </div>

      <section className="space-y-3">
        <h2 className="label-eyebrow">Top holders</h2>
        <div className="border border-border bg-card divide-y divide-border">
          {data.top.length === 0 && (
            <div className="px-4 py-6 text-sm text-muted-foreground">No holders found.</div>
          )}
          {data.top.map((h, i) => (
            <div
              key={h.address}
              className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-sm"
            >
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs text-muted-foreground w-6">{i + 1}</span>
                <Link
                  to="/$chain/address/$address"
                  params={{ chain, address: h.address }}
                  className="font-mono text-primary hover:underline break-all"
                >
                  {h.address}
                </Link>
              </div>
              <span className="font-mono">{h.balance}</span>
            </div>
          ))}
        </div>
        {!data.synced && (
          <p className="text-xs text-muted-foreground">
            Token scanner is still catching up (at block #{data.omni_height.toLocaleString()}) —
            balances may be incomplete.
          </p>
        )}
      </section>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border border-border bg-card p-4 flex flex-col gap-1">
      <span className="label-eyebrow">{label}</span>
      <div className="font-mono text-sm">{children}</div>
    </div>
  );
}
