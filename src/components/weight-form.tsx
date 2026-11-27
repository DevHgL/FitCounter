"use client";

import { useActionState } from "react";
import { logWeight, type ProfileState } from "@/app/actions/profile";

export function WeightForm({ current }: { current: number }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(logWeight, {});

  return (
    <form action={action} className="card">
      <label className="label" htmlFor="weight_today">Registrar peso de hoje</label>
      <div className="flex gap-2">
        <input
          id="weight_today"
          name="weight_kg"
          type="number"
          inputMode="decimal"
          step="0.1"
          min={25}
          max={400}
          required
          defaultValue={current}
          className="input"
        />
        <button type="submit" disabled={pending} className="btn-primary shrink-0">
          {pending ? "…" : "Registrar"}
        </button>
      </div>
      {state.error && <p className="mt-2 text-sm text-danger">{state.error}</p>}
      {state.saved && <p className="mt-2 text-sm text-accent">Peso registrado.</p>}
    </form>
  );
}
