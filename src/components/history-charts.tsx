"use client";

import { useSyncExternalStore } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { fmt } from "@/lib/nutrition";

interface Day {
  date: string;
  label: string;
  kcal: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
}

interface WeightPoint {
  date: string;
  label: string;
  weight_kg: number;
}

const TOKENS = ["--surface", "--surface-2", "--border", "--text", "--text-2", "--text-3", "--series-1", "--series-2", "--series-3"] as const;
type Theme = Record<(typeof TOKENS)[number], string>;

// SVG não resolve var() em atributos, então lemos os tokens e reagimos à troca de tema.
const darkQuery = () => window.matchMedia("(prefers-color-scheme: dark)");
function subscribeTheme(cb: () => void) {
  const mq = darkQuery();
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
let cachedKey = "";
let cachedTheme: Theme | null = null;
function readTheme(): Theme | null {
  const style = getComputedStyle(document.documentElement);
  const theme = Object.fromEntries(TOKENS.map((t) => [t, style.getPropertyValue(t).trim()])) as Theme;
  const key = JSON.stringify(theme);
  if (key !== cachedKey) {
    cachedKey = key;
    cachedTheme = theme;
  }
  return cachedTheme;
}
function useTheme() {
  return useSyncExternalStore(subscribeTheme, readTheme, () => null);
}

const MACROS = [
  { key: "protein_g", name: "Proteína", color: "--series-1" },
  { key: "carbs_g", name: "Carboidratos", color: "--series-2" },
  { key: "fat_g", name: "Gordura", color: "--series-3" },
] as const;

export function HistoryCharts({ days, weights, kcalTarget }: { days: Day[]; weights: WeightPoint[]; kcalTarget: number }) {
  const t = useTheme();
  if (!t) return <div className="h-[600px]" />;

  const axis = { stroke: t["--text-3"], fontSize: 11, tickLine: false, axisLine: false } as const;
  const interval = days.length > 14 ? Math.ceil(days.length / 7) - 1 : 0;
  const tooltipStyle = {
    contentStyle: {
      background: t["--surface"],
      border: `1px solid ${t["--border"]}`,
      borderRadius: 12,
      fontSize: 12,
      color: t["--text"],
    },
    labelStyle: { color: t["--text-2"], marginBottom: 4 },
    itemStyle: { color: t["--text"], padding: 0 },
    cursor: { fill: t["--surface-2"] },
  };

  return (
    <div className="space-y-5">
      <ChartCard title="Calorias por dia" subtitle={`Meta: ${fmt(kcalTarget)} kcal`}>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={days} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={t["--border"]} />
            <XAxis dataKey="label" interval={interval} {...axis} />
            <YAxis {...axis} width={48} />
            <Tooltip {...tooltipStyle} formatter={(v) => [`${fmt(Number(v))} kcal`, "Consumido"]} />
            <ReferenceLine
              y={kcalTarget}
              stroke={t["--text-2"]}
              strokeDasharray="4 4"
              label={{ value: "Meta", position: "insideTopRight", fill: t["--text-2"], fontSize: 11 }}
            />
            <Bar dataKey="kcal" fill={t["--series-1"]} radius={[4, 4, 0, 0]} maxBarSize={28} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title="Macros por dia" subtitle="gramas">
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={days} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={t["--border"]} />
            <XAxis dataKey="label" interval={interval} {...axis} />
            <YAxis {...axis} width={48} />
            <Tooltip {...tooltipStyle} formatter={(v, name) => [`${fmt(Number(v))} g`, name]} />
            <Legend
              iconType="circle"
              iconSize={8}
              wrapperStyle={{ fontSize: 12, color: t["--text-2"], paddingTop: 8 }}
              formatter={(value) => <span style={{ color: t["--text-2"] }}>{value}</span>}
            />
            {MACROS.map((m, i) => (
              <Bar
                key={m.key}
                dataKey={m.key}
                name={m.name}
                stackId="macros"
                fill={t[m.color]}
                stroke={t["--surface"]}
                strokeWidth={2}
                radius={i === MACROS.length - 1 ? [4, 4, 0, 0] : 0}
                maxBarSize={28}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {weights.length > 0 && (
        <ChartCard title="Peso" subtitle="kg">
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={weights} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={t["--border"]} />
              <XAxis dataKey="label" {...axis} />
              <YAxis {...axis} width={48} domain={["dataMin - 1", "dataMax + 1"]} tickFormatter={(v) => fmt(v, 1)} />
              <Tooltip {...tooltipStyle} cursor={{ stroke: t["--border"] }} formatter={(v) => [`${fmt(Number(v), 1)} kg`, "Peso"]} />
              <Line
                type="monotone"
                dataKey="weight_kg"
                stroke={t["--series-1"]}
                strokeWidth={2}
                dot={{ r: 4, fill: t["--series-1"], stroke: t["--surface"], strokeWidth: 2 }}
                activeDot={{ r: 6, stroke: t["--surface"], strokeWidth: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
      )}

      <details className="card text-sm">
        <summary className="cursor-pointer font-medium text-text-2">Ver dados em tabela</summary>
        <table className="mt-3 w-full tabular-nums">
          <thead className="text-left text-xs text-text-3">
            <tr>
              <th className="py-1 font-medium">Dia</th>
              <th className="py-1 text-right font-medium">kcal</th>
              <th className="py-1 text-right font-medium">Prot</th>
              <th className="py-1 text-right font-medium">Carb</th>
              <th className="py-1 text-right font-medium">Gord</th>
            </tr>
          </thead>
          <tbody>
            {days.filter((d) => d.kcal !== null).reverse().map((d) => (
              <tr key={d.date} className="border-t border-border">
                <td className="py-1.5">{d.label}</td>
                <td className="py-1.5 text-right">{fmt(d.kcal!)}</td>
                <td className="py-1.5 text-right">{d.protein_g}g</td>
                <td className="py-1.5 text-right">{d.carbs_g}g</td>
                <td className="py-1.5 text-right">{d.fat_g}g</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

function ChartCard({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <section className="card">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="font-semibold">{title}</h2>
        <span className="text-xs text-text-3">{subtitle}</span>
      </div>
      {children}
    </section>
  );
}
