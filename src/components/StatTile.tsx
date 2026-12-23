export function StatTile({
  label,
  value,
  sub,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
}) {
  return (
    <div className="border border-border bg-card p-4 flex flex-col gap-1.5">
      <span className="label-eyebrow">{label}</span>
      <span className="font-mono text-lg text-foreground" suppressHydrationWarning>
        {value}
      </span>
      {sub && (
        <span className="text-xs text-muted-foreground font-mono" suppressHydrationWarning>
          {sub}
        </span>
      )}
    </div>
  );
}
