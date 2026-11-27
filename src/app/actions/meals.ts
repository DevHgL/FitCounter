"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const MealSchema = z.object({
  eaten_on: z.iso.date(),
  meal_type: z.enum(["breakfast", "lunch", "snack", "dinner"]),
  photo_path: z.string().nullable(),
  description: z.string().max(300).nullable(),
  items: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        portion_g: z.number().min(0).max(10000),
        kcal: z.number().min(0).max(20000),
        protein_g: z.number().min(0).max(2000),
        carbs_g: z.number().min(0).max(2000),
        fat_g: z.number().min(0).max(2000),
      }),
    )
    .min(1, "Adicione pelo menos um alimento"),
});

export type SaveMealInput = z.infer<typeof MealSchema>;

export async function saveMeal(input: SaveMealInput): Promise<{ error: string } | void> {
  const parsed = MealSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  const { items, ...meal } = parsed.data;

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) redirect("/login");
  if (meal.photo_path && !meal.photo_path.startsWith(`${userId}/`)) return { error: "Foto inválida" };

  const { data: created, error } = await supabase.from("meals").insert(meal).select("id").single();
  if (error || !created) return { error: "Não foi possível salvar a refeição." };

  const round1 = (n: number) => Math.round(n * 10) / 10;
  const { error: itemsError } = await supabase.from("meal_items").insert(
    items.map((item, position) => ({
      meal_id: created.id,
      position,
      name: item.name,
      portion_g: round1(item.portion_g),
      kcal: round1(item.kcal),
      protein_g: round1(item.protein_g),
      carbs_g: round1(item.carbs_g),
      fat_g: round1(item.fat_g),
    })),
  );
  if (itemsError) {
    await supabase.from("meals").delete().eq("id", created.id);
    return { error: "Não foi possível salvar os alimentos." };
  }

  revalidatePath("/", "layout");
  redirect(`/?date=${meal.eaten_on}`);
}

export async function deleteMeal(formData: FormData) {
  const id = z.uuid().parse(formData.get("id"));
  const supabase = await createClient();

  const { data: meal } = await supabase
    .from("meals")
    .delete()
    .eq("id", id)
    .select("photo_path")
    .maybeSingle();
  if (meal?.photo_path) await supabase.storage.from("meal-photos").remove([meal.photo_path]);

  revalidatePath("/", "layout");
}
