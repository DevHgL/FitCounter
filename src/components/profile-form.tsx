"use client";

import { useActionState, useMemo, useState } from "react";
import { saveProfile, type ProfileState } from "@/app/actions/profile";
import { computeTargets, fmt } from "@/lib/nutrition";
import { ACTIVITY_LEVELS, GOALS, type Profile } from "@/lib/types";

type Mode = "onboarding" | "edit";

export function ProfileForm({ mode, profile }: { mode: Mode; profile?: Profile }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(saveProfile, {});
  const [values, setValues] = useState({
    sex: profile?.sex ?? "female",
    birth_date: profile?.birth_date ?? "",
    height_cm: profile?.height_cm?.toString() ?? "",
    weight_kg: profile?.weight_kg?.toString() ?? "",
    activity_level: profile?.activity_level ?? "light",
    goal: profile?.goal ?? "maintain",
  });
  const [custom, setCustom] = useState(false);

  const targets = useMemo(() => {
    const h = Number(values.height_cm);
    const w = Number(values.weight_kg);
    if (!values.birth_date || !h || !w) return null;
    return computeTargets({
      sex: values.sex,
      birthDate: values.birth_date,
      heightCm: h,
      weightKg: w,
      activityLevel: values.activity_level,
      goal: values.goal,
    });
  }, [values]);

  const set = (key: keyof typeof values) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setValues((v) => ({ ...v, [key]: e.target.value }));

  return (
    <form
      action={action}
      onSubmit={(e) => {
        // No onboarding, usa o fuso do navegador; depois mantém o salvo.
        if (!profile) e.currentTarget.timezone.value = Intl.DateTimeFormat().resolvedOptions().timeZone;
      }}
      className="space-y-5"
    >
      <input type="hidden" name="mode" value={mode} />
      <input type="hidden" name="timezone" defaultValue={profile?.timezone ?? "America/Sao_Paulo"} />

      <div className="card space-y-4">
        <div>
          <label className="label" htmlFor="name">Nome</label>
          <input id="name" name="name" required defaultValue={profile?.name} className="input" />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="sex">Sexo biológico</label>
            <select id="sex" name="sex" value={values.sex} onChange={set("sex")} className="input">
              <option value="female">Feminino</option>
              <option value="male">Masculino</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="birth_date">Nascimento</label>
            <input
              id="birth_date"
              name="birth_date"
              type="date"
              required
              value={values.birth_date}
              onChange={set("birth_date")}
              className="input"
            />
          </div>
          <div>
            <label className="label" htmlFor="height_cm">Altura (cm)</label>
            <input
              id="height_cm"
              name="height_cm"
              type="number"
              inputMode="decimal"
              min={80}
              max={260}
              step="0.1"
              required
              value={values.height_cm}
              onChange={set("height_cm")}
              className="input"
            />
          </div>
          <div>
            <label className="label" htmlFor="weight_kg">Peso (kg)</label>
            <input
              id="weight_kg"
              name="weight_kg"
              type="number"
              inputMode="decimal"
              min={25}
              max={400}
              step="0.1"
              required
              value={values.weight_kg}
              onChange={set("weight_kg")}
              className="input"
            />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="activity_level">Nível de atividade</label>
          <select
            id="activity_level"
            name="activity_level"
            value={values.activity_level}
            onChange={set("activity_level")}
            className="input"
          >
            {ACTIVITY_LEVELS.map((a) => (
              <option key={a.value} value={a.value}>
                {a.label} — {a.hint}
              </option>
            ))}
          </select>
        </div>

        <fieldset>
          <legend className="label">Objetivo</legend>
          <div className="grid grid-cols-3 gap-2">
            {GOALS.map((g) => (
              <label
                key={g.value}
                className={`cursor-pointer rounded-xl border px-2 py-2.5 text-center text-sm ${
                  values.goal === g.value
                    ? "border-accent bg-accent-soft font-medium"
                    : "border-border text-text-2"
                }`}
              >
                <input
                  type="radio"
                  name="goal"
                  value={g.value}
                  checked={values.goal === g.value}
                  onChange={set("goal")}
                  className="sr-only"
                />
                {g.label}
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="card space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-semibold">Sua meta diária</h2>
          {targets && !custom && (
            <span className="text-xs text-text-3">
              TMB {fmt(targets.bmr)} · gasto {fmt(targets.tdee)} kcal
            </span>
          )}
        </div>

        {custom ? (
          <div className="grid grid-cols-2 gap-3">
            <TargetInput name="kcal_target" label="Calorias (kcal)" initial={profile?.kcal_target ?? targets?.kcal_target} />
            <TargetInput name="protein_target_g" label="Proteína (g)" initial={profile?.protein_target_g ?? targets?.protein_target_g} />
            <TargetInput name="carbs_target_g" label="Carboidratos (g)" initial={profile?.carbs_target_g ?? targets?.carbs_target_g} />
            <TargetInput name="fat_target_g" label="Gordura (g)" initial={profile?.fat_target_g ?? targets?.fat_target_g} />
          </div>
        ) : targets ? (
          <div className="grid grid-cols-4 gap-2 text-center">
            <Stat value={fmt(targets.kcal_target)} label="kcal" />
            <Stat value={`${targets.protein_target_g}g`} label="proteína" />
            <Stat value={`${targets.carbs_target_g}g`} label="carbo" />
            <Stat value={`${targets.fat_target_g}g`} label="gordura" />
          </div>
        ) : (
          <p className="text-sm text-text-3">Preencha seus dados para calcular.</p>
        )}

        <label className="flex items-center gap-2 text-sm text-text-2">
          <input
            type="checkbox"
            name="custom_targets"
            checked={custom}
            onChange={(e) => setCustom(e.target.checked)}
            className="size-4 accent-[var(--accent)]"
          />
          Definir metas manualmente
        </label>
      </div>

      {state.error && <p className="text-sm text-danger">{state.error}</p>}
      {state.saved && <p className="text-sm text-accent">Perfil atualizado.</p>}

      <button type="submit" disabled={pending} className="btn-primary w-full">
        {pending ? "Salvando…" : mode === "onboarding" ? "Começar" : "Salvar"}
      </button>
    </form>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-xl bg-surface-2 px-1 py-2.5">
      <div className="font-semibold tabular-nums">{value}</div>
      <div className="text-xs text-text-3">{label}</div>
    </div>
  );
}

function TargetInput({ name, label, initial }: { name: string; label: string; initial?: number }) {
  return (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <input
        id={name}
        name={name}
        type="number"
        inputMode="numeric"
        min={0}
        required
        defaultValue={initial}
        className="input"
      />
    </div>
  );
}
