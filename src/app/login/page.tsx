import { Suspense } from "react";
import { AuthForm } from "./auth-form";

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-4 py-12">
      <div className="mb-8 text-center">
        <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-accent text-2xl text-accent-ink">
          🍽️
        </div>
        <h1 className="text-2xl font-semibold">FitCounter</h1>
        <p className="mt-1 text-sm text-text-2">Fotografe o prato, a gente conta as calorias.</p>
      </div>
      <Suspense>
        <LinkError searchParams={searchParams} />
      </Suspense>
      <AuthForm />
    </main>
  );
}

async function LinkError({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { error } = await searchParams;
  if (error !== "link") return null;
  return (
    <p className="mb-4 rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger">
      Link de confirmação inválido ou expirado.
    </p>
  );
}
