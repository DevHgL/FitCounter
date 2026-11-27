import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ProfileForm } from "@/components/profile-form";
import { createClient } from "@/lib/supabase/server";

export default function OnboardingPage() {
  return (
    <Suspense>
      <Onboarding />
    </Suspense>
  );
}

async function Onboarding() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select("id").eq("id", userId).maybeSingle();
  if (profile) redirect("/");

  return (
    <main className="mx-auto w-full max-w-lg px-4 py-10">
      <h1 className="text-2xl font-semibold">Vamos calcular sua meta</h1>
      <p className="mb-6 mt-1 text-sm text-text-2">
        Usamos a fórmula de Mifflin-St Jeor e seu nível de atividade. Você pode ajustar depois.
      </p>
      <ProfileForm mode="onboarding" />
    </main>
  );
}
