import Link from "next/link";
import { HistoryCharts } from "@/components/history-charts";
import { addDays, shortDate, todayIn } from "@/lib/dates";
import { fmt } from "@/lib/nutrition";
import { requireProfile } from "@/lib/supabase/server";
import type { DailyTotal } from "@/lib/types";

const RANGES = [7, 30, 90] as const;

export default async function HistoryPage({ searchParams }: PageProps<"/history">) {
  const { supabase, profile } = await requireProfile();
  const { range: rangeParam } = await searchParams;
  const range = RANGES.find((r) => String(r) === rangeParam) ?? 7;

  const today = todayIn(profile.timezone);
  const start = addDays(today, -(range - 1));

  const [{ data: totals }, { data: weights }] = await Promise.all([
    supabase
      .from("daily_totals")
      .select("eaten_on, kcal, protein_g, carbs_g, fat_g")
      .gte("eaten_on", start)
      .lte("eaten_on", today),
    supabase
      .from("weight_logs")
      .select("logged_on, weight_kg")
      .gte("logged_on", start)
      .lte("logged_on", today)
      .order("logged_on"),
  ]);

  const byDay = new Map((totals as DailyTotal[] | null)?.map((t) => [t.eaten_on, t]));
  const days = Array.from({ length: range }, (_, i) => {
    const date = addDays(start, i);
    const t = byDay.get(date);
    return {
      date,
      label: shortDate(date),
      kcal: t ? Math.round(t.kcal) : null,
      protein_g: t ? Math.round(t.protein_g) : null,
      carbs_g: t ? Math.round(t.carbs_g) : null,
      fat_g: t ? Math.round(t.fat_g) : null,
    };
  });
  const weightPoints = (weights ?? []).map((w) => ({
    date: w.logged_on as string,
    label: shortDate(w.logged_on),
    weight_kg: Number(w.weight_kg),
  }));

  const logged = days.filter((d) => d.kcal !== null);
  const avgKcal = logged.length ? logged.reduce((s, d) => s + d.kcal!, 0) / logged.length : null;
  const onTarget = logged.filter((d) => Math.abs(d.kcal! - profile.kcal_target) <= profile.kcal_target * 0.1).length;
  const weightDelta =
    weightPoints.length >= 2 ? weightPoints.at(-1)!.weight_kg - weightPoints[0].weight_kg : null;

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">Histórico</h1>
        <div className="flex gap-1 rounded-xl bg-surface-2 p-1 text-sm">
          {RANGES.map((r) => (
            <Link
              key={r}
              href={`/history?range=${r}`}
              className={`rounded-lg px-3 py-1.5 font-medium ${r === range ? "bg-surface shadow-sm" : "text-text-2"}`}
            >
              {r}d
            </Link>
          ))}
        </div>
      </header>

      <div className="grid grid-cols-3 gap-2">
        <StatTile label="Média diária" value={avgKcal !== null ? fmt(avgKcal) : "—"} unit="kcal" />
        <StatTile label="Dias na meta ±10%" value={`${onTarget}/${logged.length}`} unit="dias" />
        <StatTile
          label="Peso"
          value={fmt(Number(profile.weight_kg), 1)}
          unit={weightDelta !== null ? `kg (${weightDelta > 0 ? "+" : ""}${fmt(weightDelta, 1)})` : "kg"}
        />
      </div>

      {logged.length === 0 && weightPoints.length === 0 ? (
        <p className="card text-center text-sm text-text-3">Nenhum registro nesse período ainda.</p>
      ) : (
        <HistoryCharts days={days} weights={weightPoints} kcalTarget={profile.kcal_target} />
      )}
    </div>
  );
}

function StatTile({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div className="card p-3">
      <div className="text-xs text-text-3">{label}</div>
      <div className="mt-1 text-xl font-semibold tabular-nums">{value}</div>
      <div className="text-xs text-text-3">{unit}</div>
    </div>
  );
}
