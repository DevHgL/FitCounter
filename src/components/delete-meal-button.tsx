"use client";

import { useTransition } from "react";
import { deleteMeal } from "@/app/actions/meals";

export function DeleteMealButton({ id }: { id: string }) {
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      aria-label="Excluir refeição"
      className="-m-1 shrink-0 rounded-lg p-1 text-text-3 hover:bg-surface-2 hover:text-danger disabled:opacity-40"
      onClick={() => {
        if (!confirm("Excluir esta refeição?")) return;
        const fd = new FormData();
        fd.set("id", id);
        startTransition(() => deleteMeal(fd));
      }}
    >
      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
        <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
      </svg>
    </button>
  );
}
