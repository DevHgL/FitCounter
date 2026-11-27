import { Suspense } from "react";
import { BottomNav } from "@/components/bottom-nav";
import { requireProfile } from "@/lib/supabase/server";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <main className="mx-auto w-full max-w-lg flex-1 px-4 pb-28 pt-6">
        <Suspense fallback={<PageSkeleton />}>
          <ProfileGate>{children}</ProfileGate>
        </Suspense>
      </main>
      <BottomNav />
    </>
  );
}

async function ProfileGate({ children }: { children: React.ReactNode }) {
  await requireProfile();
  return children;
}

function PageSkeleton() {
  return (
    <div className="animate-pulse space-y-5" aria-busy="true" aria-label="Carregando">
      <div className="mx-auto h-7 w-32 rounded-lg bg-surface-2" />
      <div className="h-40 rounded-2xl bg-surface-2" />
      <div className="h-20 rounded-2xl bg-surface-2" />
      <div className="h-20 rounded-2xl bg-surface-2" />
    </div>
  );
}
