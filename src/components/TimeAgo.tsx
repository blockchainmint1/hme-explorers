import { useEffect, useState } from "react";
import { timeAgo } from "@/lib/format";

/** Relative time that only renders on the client, so SSR never mismatches. */
export function TimeAgo({ unix }: { unix: number }) {
  const [label, setLabel] = useState("—");
  useEffect(() => {
    const update = () => setLabel(timeAgo(unix));
    update();
    const id = window.setInterval(update, 15_000);
    return () => window.clearInterval(id);
  }, [unix]);
  return <span suppressHydrationWarning>{label}</span>;
}
