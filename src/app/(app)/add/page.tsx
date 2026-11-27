import { AddMeal } from "@/components/add-meal";
import { isIsoDate, todayIn } from "@/lib/dates";
import { requireProfile } from "@/lib/supabase/server";
import { MEAL_TYPES, type MealType } from "@/lib/types";

export default async function AddPage({ searchParams }: PageProps<"/add">) {
  const { userId, profile } = await requireProfile();
  const { meal, date } = await searchParams;
  const today = todayIn(profile.timezone);

  return (
    <AddMeal
      userId={userId}
      today={today}
      initialDate={isIsoDate(date) && date <= today ? date : today}
      initialMeal={MEAL_TYPES.some((m) => m.value === meal) ? (meal as MealType) : undefined}
    />
  );
}
