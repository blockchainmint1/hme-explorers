import { createFileRoute } from "@tanstack/react-router";
import { Activity } from "lucide-react";
export const Route = createFileRoute("/zcu/movement")({
  head: () => ({
    meta: [
      { title: "ZCU Movement — Large Transfers" },
      {
        name: "description",
        content: "Monitor significant Zero Chill Units transfers and protocol movement.",
      },
      { property: "og:title", content: "ZCU Large Transfers" },
      { property: "og:description", content: "Large-transfer monitoring for Zero Chill Units." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MovementPage,
});
function MovementPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10">
      <header>
        <span className="label-eyebrow">Movement monitor</span>
        <h1 className="text-4xl font-extrabold uppercase italic">Large transfers</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Chain-wide high-value transfer monitoring is not connected yet.
        </p>
      </header>
      <div className="border border-primary/30 bg-primary/5 p-8">
        <Activity className="size-5 text-primary" />
        <div className="mt-4 font-mono text-xs font-bold uppercase text-primary">
          Chain-wide feed unavailable
        </div>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Indexed history is available on individual account pages and transactions are available
          within blocks. A complete chain-wide transfer feed and monitoring policy are still needed
          for this page. No incomplete sample is presented as a complete movement history.
        </p>
      </div>
    </div>
  );
}
