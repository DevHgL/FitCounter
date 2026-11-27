"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { todayIn } from "@/lib/dates";
import { computeTargets } from "@/lib/nutrition";
import { createClient } from "@/lib/supabase/server";

export type ProfileState = { error?: string; saved?: boolean };

const ProfileSchema = z.object({
  name: z.string().trim().min(1, "Informe seu nome").max(80),
  sex: z.enum(["male", "female"]),
  birth_date: z.iso.date("Data de nascimento inválida"),
  height_cm: z.coerce.number().min(80).max(260),
  weight_kg: z.coerce.number().min(25).max(400),
  activity_level: z.enum(["sedentary", "light", "moderate", "active", "very_active"]),
  goal: z.enum(["lose", "maintain", "gain"]),
  timezone: z.string().min(1).default("America/Sao_Paulo"),
});

const OverrideSchema = z.object({
  kcal_target: z.coerce.number().int().min(800).max(10000),
  protein_target_g: z.coerce.number().int().min(0).max(1000),
  carbs_target_g: z.coerce.number().int().min(0).max(2000),
  fat_target_g: z.coerce.number().int().min(0).max(1000),
});

async function userOrRedirect() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/login");
  return { supabase, userId };
}

export async function saveProfile(_: ProfileState, formData: FormData): Promise<ProfileState> {
  const parsed = ProfileSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  const p = parsed.data;

  let targets = computeTargets({
    sex: p.sex,
    birthDate: p.birth_date,
    heightCm: p.height_cm,
    weightKg: p.weight_kg,
    activityLevel: p.activity_level,
    goal: p.goal,
  });

  const isOnboarding = formData.get("mode") === "onboarding";
  if (formData.get("custom_targets") === "on") {
    const o = OverrideSchema.safeParse(Object.fromEntries(formData));
    if (!o.success) return { error: "Metas personalizadas inválidas" };
    targets = { ...targets, ...o.data };
  }

  const { supabase, userId } = await userOrRedirect();
  const { error } = await supabase.from("profiles").upsert({
    id: userId,
    ...p,
    kcal_target: targets.kcal_target,
    protein_target_g: targets.protein_target_g,
    carbs_target_g: targets.carbs_target_g,
    fat_target_g: targets.fat_target_g,
    updated_at: new Date().toISOString(),
  });
  if (error) return { error: "Não foi possível salvar o perfil." };

  await supabase
    .from("weight_logs")
    .upsert(
      { user_id: userId, logged_on: todayIn(p.timezone), weight_kg: p.weight_kg },
      { onConflict: "user_id,logged_on" },
    );

  revalidatePath("/", "layout");
  if (isOnboarding) redirect("/");
  return { saved: true };
}

export async function logWeight(_: ProfileState, formData: FormData): Promise<ProfileState> {
  const weight = z.coerce.number().min(25).max(400).safeParse(formData.get("weight_kg"));
  if (!weight.success) return { error: "Peso inválido" };

  const { supabase, userId } = await userOrRedirect();
  const { data: profile } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", userId)
    .single();

  const { error } = await supabase
    .from("weight_logs")
    .upsert(
      { user_id: userId, logged_on: todayIn(profile?.timezone ?? "America/Sao_Paulo"), weight_kg: weight.data },
      { onConflict: "user_id,logged_on" },
    );
  if (error) return { error: "Não foi possível registrar o peso." };

  await supabase.from("profiles").update({ weight_kg: weight.data }).eq("id", userId);
  revalidatePath("/", "layout");
  return { saved: true };
}
