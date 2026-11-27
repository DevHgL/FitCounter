export type Sex = "male" | "female";
export type ActivityLevel = "sedentary" | "light" | "moderate" | "active" | "very_active";
export type Goal = "lose" | "maintain" | "gain";
export type MealType = "breakfast" | "lunch" | "snack" | "dinner";

export interface Macros {
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

export interface Profile {
  id: string;
  name: string;
  sex: Sex;
  birth_date: string;
  height_cm: number;
  weight_kg: number;
  activity_level: ActivityLevel;
  goal: Goal;
  timezone: string;
  kcal_target: number;
  protein_target_g: number;
  carbs_target_g: number;
  fat_target_g: number;
}

export interface MealItem extends Macros {
  id?: string;
  name: string;
  portion_g: number;
}

export interface Meal {
  id: string;
  eaten_on: string;
  meal_type: MealType;
  photo_path: string | null;
  description: string | null;
  created_at: string;
  meal_items: MealItem[];
}

export interface DailyTotal extends Macros {
  eaten_on: string;
}

export const MEAL_TYPES: { value: MealType; label: string }[] = [
  { value: "breakfast", label: "Café da manhã" },
  { value: "lunch", label: "Almoço" },
  { value: "snack", label: "Lanche" },
  { value: "dinner", label: "Jantar" },
];

export const ACTIVITY_LEVELS: { value: ActivityLevel; label: string; hint: string }[] = [
  { value: "sedentary", label: "Sedentário", hint: "Pouco ou nenhum exercício" },
  { value: "light", label: "Leve", hint: "Exercício 1–3x por semana" },
  { value: "moderate", label: "Moderado", hint: "Exercício 3–5x por semana" },
  { value: "active", label: "Ativo", hint: "Exercício 6–7x por semana" },
  { value: "very_active", label: "Muito ativo", hint: "Treino intenso diário ou trabalho físico" },
];

export const GOALS: { value: Goal; label: string }[] = [
  { value: "lose", label: "Perder peso" },
  { value: "maintain", label: "Manter peso" },
  { value: "gain", label: "Ganhar massa" },
];
