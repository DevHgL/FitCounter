import type { ActivityLevel, Goal, Macros, MealItem, Sex } from "@/lib/types";

const ACTIVITY_FACTOR: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

const GOAL_KCAL_DELTA: Record<Goal, number> = { lose: -500, maintain: 0, gain: 300 };
const PROTEIN_G_PER_KG: Record<Goal, number> = { lose: 2.0, maintain: 1.6, gain: 1.8 };
const FAT_KCAL_SHARE = 0.25;

export interface TargetInput {
  sex: Sex;
  birthDate: string;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  goal: Goal;
}

export function ageFromBirthDate(birthDate: string, now = new Date()) {
  const b = new Date(birthDate);
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
  return age;
}

/** TMB (Mifflin-St Jeor) × fator de atividade, ajustada pelo objetivo. */
export function computeTargets(input: TargetInput) {
  const age = ageFromBirthDate(input.birthDate);
  const bmr =
    10 * input.weightKg + 6.25 * input.heightCm - 5 * age + (input.sex === "male" ? 5 : -161);
  const tdee = bmr * ACTIVITY_FACTOR[input.activityLevel];
  const floor = input.sex === "male" ? 1500 : 1200;
  const kcal = Math.max(floor, Math.round((tdee + GOAL_KCAL_DELTA[input.goal]) / 10) * 10);

  const protein = Math.round(input.weightKg * PROTEIN_G_PER_KG[input.goal]);
  const fat = Math.round((kcal * FAT_KCAL_SHARE) / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));

  return {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    kcal_target: kcal,
    protein_target_g: protein,
    carbs_target_g: carbs,
    fat_target_g: fat,
  };
}

export function sumMacros(items: Pick<MealItem, keyof Macros>[]): Macros {
  return items.reduce<Macros>(
    (acc, i) => ({
      kcal: acc.kcal + Number(i.kcal),
      protein_g: acc.protein_g + Number(i.protein_g),
      carbs_g: acc.carbs_g + Number(i.carbs_g),
      fat_g: acc.fat_g + Number(i.fat_g),
    }),
    { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0 },
  );
}

export const fmt = (n: number, digits = 0) =>
  Number(n).toLocaleString("pt-BR", { maximumFractionDigits: digits });
