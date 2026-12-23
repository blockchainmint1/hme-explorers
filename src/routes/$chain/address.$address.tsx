import { createFileRoute } from "@tanstack/react-router";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { QRCodeSVG } from "qrcode.react";
import { formatCoin, shortHash, timeAgo } from "@/lib/format";
import type { AddressTokensResponse, AddressTokenTxsResponse } from "@/lib/utxo/api";
import { addressQO, addressTokenTxsQO, addressTokensQO, addressTxsQO } from "@/lib/utxo/queries";
import { useUtxoChain, utxoChain } from "@/lib/use-chain";
import { HashLink } from "@/components/HashLink";
import { Copy, Check } from "lucide-react";
import { useState } from "react";
import { labelFor, CATEGORY_META } from "@/lib/utxo/address-labels";

export const Route = createFileRoute("/$chain/address/$address")({
  head: ({ params }) => {
    const c = utxoChain(params.chain);
    return {
      meta: [
        { title: `Address ${shortHash(params.address, 6, 6)} — ${c.ticker} Explorer` },
        {
          name: "description",
          content: `${c.name} address ${params.address} — balance, transaction count, and recent history.`,
        },
      ],
    };
  },
  component: AddressPage,
});

function AddressPage() {
  const c = useUtxoChain();
  const chain = c.id;
  const { address } = Route.useParams();
  // The indexers accept any string, so reject shapes that cannot be an address here.
  const plausible = /^[A-Za-z0-9]{20,100}$/.test(address);
  const infoQ = useQuery({ ...addressQO(chain, address), enabled: plausible });
  const txsQ = useQuery({ ...addressTxsQO(chain, address), enabled: plausible });
  const tokensQ = useQuery({ ...addressTokensQO(chain, address), enabled: plausible && c.tokens });
  const tokenTxsQ = useQuery({
    ...addressTokenTxsQO(chain, address),
    enabled: plausible && c.tokens,
  });
  const info = infoQ.data;
  const txs = txsQ.data;

  if (infoQ.error || !plausible) {
    const msg = String((infoQ.error as Error | null)?.message ?? "");
    const invalid = !plausible || msg.startsWith("400") || msg.startsWith("404");
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 space-y-4">
        <span className="label-eyebrow">Address</span>
        <h1 className="font-mono text-lg break-all text-primary">{address}</h1>
        <div className="border border-border bg-card p-6 space-y-2">
          <p className="text-sm">
            {invalid
              ? `That doesn't look like a valid ${c.name} address.`
              : "Couldn't load this address right now."}
          </p>
          <p className="text-xs text-muted-foreground">
            {invalid
              ? "Double-check the address and try again."
              : "The data service may be briefly unavailable. Try again in a minute."}
          </p>
        </div>
      </div>
    );
  }

  if (!info) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 text-sm text-muted-foreground">
        Loading address…
      </div>
    );
  }

  const confirmedBalance = info.chain_stats.funded_txo_sum - info.chain_stats.spent_txo_sum;
  const mempoolBalance = info.mempool_stats.funded_txo_sum - info.mempool_stats.spent_txo_sum;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 space-y-8">
      <div className="space-y-2">
        <span className="label-eyebrow">Address</span>
        <h1 className="font-mono text-lg sm:text-xl break-all text-primary">{address}</h1>
        <AddressCopy address={address} />
        <LabelBanner address={address} />
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="sm:col-span-2 lg:col-span-1 border border-border bg-card p-4 flex items-center justify-center">
          <QRCodeSVG value={address} size={128} bgColor="transparent" fgColor="currentColor" />
        </div>
        <Field label="Balance">{formatCoin(confirmedBalance, c.ticker)}</Field>
        <Field label="Unconfirmed">{formatCoin(mempoolBalance, c.ticker)}</Field>
        <Field label="Total received">
          {formatCoin(info.chain_stats.funded_txo_sum, c.ticker)}
        </Field>
        <Field label="Total sent">{formatCoin(info.chain_stats.spent_txo_sum, c.ticker)}</Field>
        <Field label="Tx count">{info.chain_stats.tx_count}</Field>
        <Field label="Funded outputs">{info.chain_stats.funded_txo_count}</Field>
        <Field label="Spent outputs">{info.chain_stats.spent_txo_count}</Field>
        <Field label="Mempool txs">{info.mempool_stats.tx_count}</Field>
      </div>

      {c.tokens && <TokenBalancesSection tokensQ={tokensQ} />}
      {c.tokens && <TokenTxsSection tokenTxsQ={tokenTxsQ} />}

      <section className="space-y-3">
        <h2 className="label-eyebrow">Recent transactions</h2>
        <div className="border border-border bg-card divide-y divide-border">
          {!txs && <div className="px-4 py-6 text-sm text-muted-foreground">Loading…</div>}
          {txs?.length === 0 && (
            <div className="px-4 py-6 text-sm text-muted-foreground">No transactions.</div>
          )}
          {txs?.map((tx) => (
            <div
              key={tx.txid}
              className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-sm"
            >
              <HashLink hash={tx.txid} kind="tx" head={14} tail={10} />
              <div className="flex gap-4 text-xs text-muted-foreground font-mono">
                <span>
                  {tx.status.confirmed
                    ? `#${tx.status.block_height?.toLocaleString()}`
                    : "unconfirmed"}
                </span>
                {tx.status.block_time && <span>{timeAgo(tx.status.block_time)}</span>}
                <span>fee {formatCoin(tx.fee, c.ticker)}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

type TokensQ = UseQueryResult<AddressTokensResponse>;
type TokenTxsQ = UseQueryResult<AddressTokenTxsResponse>;

function SyncNote({ synced, omniHeight }: { synced: boolean; omniHeight: number }) {
  if (synced) return null;
  return (
    <p className="text-xs text-muted-foreground">
      Token scanner is still catching up (at block #{omniHeight.toLocaleString()}) — balances may be
      incomplete.
    </p>
  );
}

function TokenBalancesSection({ tokensQ }: { tokensQ: TokensQ }) {
  const c = useUtxoChain();
  const chain = c.id;
  const data = tokensQ.data;
  if (tokensQ.error) return null;
  if (!data) {
    return (
      <section className="space-y-3">
        <h2 className="label-eyebrow">Token balances</h2>
        <div className="border border-border bg-card px-4 py-6 text-sm text-muted-foreground">
          Loading…
        </div>
      </section>
    );
  }
  if (data.tokens.length === 0) {
    return (
      <section className="space-y-3">
        <h2 className="label-eyebrow">Token balances</h2>
        <div className="border border-border bg-card px-4 py-6 text-sm text-muted-foreground">
          No Omni-Layer tokens held by this address.
        </div>
        <SyncNote synced={data.synced} omniHeight={data.omni_height} />
      </section>
    );
  }
  return (
    <section className="space-y-3">
      <h2 className="label-eyebrow">Token balances</h2>
      <div className="border border-border bg-card divide-y divide-border">
        {data.tokens.map((t) => (
          <div
            key={t.property_id}
            className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-sm"
          >
            <div className="flex items-center gap-3">
              <Link
                to="/$chain/token/$id"
                params={{ chain, id: String(t.property_id) }}
                className="font-medium text-primary hover:underline"
              >
                {t.name || `Token #${t.property_id}`}
              </Link>
              <span className="text-xs text-muted-foreground font-mono">#{t.property_id}</span>
            </div>
            <span className="font-mono">{t.balance}</span>
          </div>
        ))}
      </div>
      <SyncNote synced={data.synced} omniHeight={data.omni_height} />
    </section>
  );
}

function TokenTxsSection({ tokenTxsQ }: { tokenTxsQ: TokenTxsQ }) {
  const data = tokenTxsQ.data;
  if (tokenTxsQ.error || !data || data.txs.length === 0) return null;
  return (
    <section className="space-y-3">
      <h2 className="label-eyebrow">Token transactions</h2>
      <div className="border border-border bg-card divide-y divide-border">
        {data.txs.map((tx) => (
          <div
            key={tx.txid}
            className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-sm"
          >
            <div className="flex items-center gap-3">
              <HashLink hash={tx.txid} kind="tx" head={14} tail={10} />
              {tx.valid ? (
                <span className="text-[10px] tracking-wider uppercase font-mono px-1.5 py-0.5 bg-primary/15 text-primary rounded">
                  valid
                </span>
              ) : (
                <span
                  className="text-[10px] tracking-wider uppercase font-mono px-1.5 py-0.5 bg-destructive/15 text-destructive rounded"
                  title={tx.reason ?? undefined}
                >
                  invalid
                </span>
              )}
            </div>
            <div className="flex gap-4 text-xs text-muted-foreground font-mono">
              {tx.detail?.property_id != null && <span>token #{tx.detail.property_id}</span>}
              <span>#{tx.height.toLocaleString()}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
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

function AddressCopy({ address }: { address: string }) {
  return <AddressCopyImpl address={address} />;
}

function LabelBanner({ address }: { address: string }) {
  const c = useUtxoChain();
  const chain = c.id;
  const label = labelFor(chain, address);
  if (!label) return null;
  return (
    <div className="mt-3 border border-primary/40 bg-primary/5 p-3 rounded-md flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className="text-[10px] tracking-wider uppercase font-mono px-1.5 py-0.5 bg-primary/15 text-primary rounded">
        {CATEGORY_META[label.category].label}
      </span>
      <span className="text-sm font-medium text-foreground">{label.name}</span>
      {label.verified && (
        <span className="text-[10px] tracking-wider uppercase font-mono text-primary">
          verified
        </span>
      )}
      <p className="text-xs text-muted-foreground w-full">
        {label.description}
        {label.url && (
          <>
            {" "}
            <a
              href={label.url}
              target="_blank"
              rel="noreferrer"
              className="text-primary hover:underline"
            >
              link ↗
            </a>
          </>
        )}
      </p>
    </div>
  );
}

function AddressCopyImpl({ address }: { address: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  };
  return (
    <button
      onClick={handleCopy}
      className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
    >
      {copied ? <Check size={12} /> : <Copy size={12} />}
      {copied ? "Copied" : "Copy address"}
    </button>
  );
}
