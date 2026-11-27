import { signOut } from "@/app/actions/auth";
import { ProfileForm } from "@/components/profile-form";
import { WeightForm } from "@/components/weight-form";
import { requireProfile } from "@/lib/supabase/server";

export default async function ProfilePage() {
  const { profile } = await requireProfile();

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">Perfil</h1>
        <form action={signOut}>
          <button type="submit" className="text-sm text-text-2 hover:text-danger">Sair</button>
        </form>
      </header>

      <WeightForm current={Number(profile.weight_kg)} />
      <ProfileForm mode="edit" profile={profile} />
    </div>
  );
}
