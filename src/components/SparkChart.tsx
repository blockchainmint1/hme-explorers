import { useId } from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, YAxis } from "recharts";

interface SparkChartProps {
  data: { x: number; y: number }[];
  color?: string;
  height?: number;
  formatY?: (v: number) => string;
  formatX?: (v: number) => string;
}

export function SparkChart({
  data,
  color = "var(--primary)",
  height = 96,
  formatY = (v) => v.toString(),
  formatX = (v) => v.toString(),
}: SparkChartProps) {
  // Stable across server and client renders, unique per chart.
  const chartId = useId();
  if (!data.length) {
    return (
      <div
        className="flex items-center justify-center text-xs text-muted-foreground"
        style={{ height }}
      >
        no data
      </div>
    );
  }
  const ys = data.map((d) => d.y);
  const min = Math.min(...ys);
  const max = Math.max(...ys);
  const pad = (max - min) * 0.1 || max * 0.05 || 1;
  const gradId = `spark-${chartId.replace(/[^a-z0-9]/gi, "")}`;
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.45} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <YAxis hide domain={[min - pad, max + pad]} />
          <Tooltip
            contentStyle={{
              background: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: 6,
              fontSize: 12,
              padding: "6px 8px",
            }}
            labelStyle={{ color: "var(--muted-foreground)", fontSize: 10 }}
            itemStyle={{ color: "var(--foreground)" }}
            formatter={(v: number) => [formatY(v), ""]}
            labelFormatter={(_v: number, payload: { payload?: { x?: number } }[]) => {
              const x = payload?.[0]?.payload?.x;
              return x != null ? formatX(x) : "";
            }}
            separator=""
          />
          <Area
            type="monotone"
            dataKey="y"
            stroke={color}
            strokeWidth={2}
            fill={`url(#${gradId})`}
            isAnimationActive={false}
            dot={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
