import Image from "next/image";
import Link from "next/link";
import { DeleteMealButton } from "@/components/delete-meal-button";
import { MacroSummary } from "@/components/macro-summary";
import { addDays, formatDayLabel, isIsoDate, todayIn } from "@/lib/dates";
import { fmt, sumMacros } from "@/lib/nutrition";
import { requireProfile } from "@/lib/supabase/server";
import { MEAL_TYPES, type Meal } from "@/lib/types";

export default async function DiaryPage({ searchParams }: PageProps<"/">) {
  const { supabase, profile } = await requireProfile();
  const today = todayIn(profile.timezone);
  const { date: dateParam } = await searchParams;
  const date = isIsoDate(dateParam) ? dateParam : today;

  const { data } = await supabase
    .from("meals")
    .select("id, eaten_on, meal_type, photo_path, description, created_at, meal_items(id, name, portion_g, kcal, protein_g, carbs_g, fat_g, position)")
    .eq("eaten_on", date)
    .order("created_at")
    .order("position", { referencedTable: "meal_items" });
  const meals = (data ?? []) as Meal[];

  const paths = meals.map((m) => m.photo_path).filter((p): p is string => !!p);
  const photoUrls = new Map<string, string>();
  if (paths.length) {
    const { data: signed } = await supabase.storage.from("meal-photos").createSignedUrls(paths, 3600);
    signed?.forEach((s) => s.path && s.signedUrl && photoUrls.set(s.path, s.signedUrl));
  }

  const totals = sumMacros(meals.flatMap((m) => m.meal_items));

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between">
        <Link href={`/?date=${addDays(date, -1)}`} className="btn-ghost size-10 p-0" aria-label="Dia anterior">‹</Link>
        <div className="text-center">
          <h1 className="text-lg font-semibold capitalize">{formatDayLabel(date, today)}</h1>
          {date !== today && (
            <Link href="/" className="text-xs text-accent">Voltar para hoje</Link>
          )}
        </div>
        {date < today ? (
          <Link href={`/?date=${addDays(date, 1)}`} className="btn-ghost size-10 p-0" aria-label="Próximo dia">›</Link>
        ) : (
          <span className="size-10" />
        )}
      </header>

      <MacroSummary totals={totals} profile={profile} />

      {MEAL_TYPES.map(({ value, label }) => {
        const group = meals.filter((m) => m.meal_type === value);
        const groupKcal = sumMacros(group.flatMap((m) => m.meal_items)).kcal;
        return (
          <section key={value}>
            <div className="mb-2 flex items-baseline justify-between">
              <h2 className="font-semibold">{label}</h2>
              <span className="text-sm tabular-nums text-text-3">
                {group.length ? `${fmt(groupKcal)} kcal` : ""}
              </span>
            </div>

            {group.length === 0 ? (
              <Link
                href={`/add?meal=${value}&date=${date}`}
                className="block rounded-2xl border border-dashed border-border px-4 py-3 text-sm text-text-3 hover:bg-surface"
              >
                + Adicionar {label.toLowerCase()}
              </Link>
            ) : (
              <div className="space-y-2">
                {group.map((meal) => {
                  const mealTotals = sumMacros(meal.meal_items);
                  const photo = meal.photo_path && photoUrls.get(meal.photo_path);
                  return (
                    <article key={meal.id} className="card flex gap-3 p-3">
                      {photo ? (
                        <Image
                          src={photo}
                          alt={meal.description ?? "Foto da refeição"}
                          width={72}
                          height={72}
                          unoptimized
                          className="size-[72px] shrink-0 rounded-xl object-cover"
                        />
                      ) : (
                        <div className="flex size-[72px] shrink-0 items-center justify-center rounded-xl bg-surface-2 text-2xl">🍴</div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-sm font-medium">
                            {meal.description || meal.meal_items.map((i) => i.name).join(", ")}
                          </p>
                          <DeleteMealButton id={meal.id} />
                        </div>
                        <p className="mt-0.5 text-xs text-text-3">
                          {meal.meal_items.map((i) => `${i.name} (${fmt(i.portion_g)}g)`).join(" · ")}
                        </p>
                        <p className="mt-1.5 text-xs tabular-nums text-text-2">
                          <strong className="text-text">{fmt(mealTotals.kcal)} kcal</strong>
                          {" · "}P {fmt(mealTotals.protein_g)}g · C {fmt(mealTotals.carbs_g)}g · G {fmt(mealTotals.fat_g)}g
                        </p>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
