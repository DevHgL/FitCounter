"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { saveMeal } from "@/app/actions/meals";
import type { FoodAnalysis } from "@/lib/food-analysis";
import { fmt, sumMacros } from "@/lib/nutrition";
import { createClient } from "@/lib/supabase/client";
import { MEAL_TYPES, type Macros, type MealType } from "@/lib/types";

type Step = "pick" | "uploading" | "analyzing" | "review";
type MacroKey = keyof Macros;

interface EditableItem extends Macros {
  key: string;
  name: string;
  portion_g: number;
  confidence?: "low" | "medium" | "high";
  /** Macros por grama, para reescalar quando a porção muda. */
  density: Macros | null;
}

const MACRO_FIELDS: { key: MacroKey; label: string }[] = [
  { key: "kcal", label: "kcal" },
  { key: "protein_g", label: "Prot" },
  { key: "carbs_g", label: "Carb" },
  { key: "fat_g", label: "Gord" },
];

const MAX_DIMENSION = 1280;

function defaultMealType(): MealType {
  const h = new Date().getHours() + new Date().getMinutes() / 60;
  if (h < 10.5) return "breakfast";
  if (h < 15) return "lunch";
  if (h < 18.5) return "snack";
  return "dinner";
}

function densityOf(item: Macros & { portion_g: number }): Macros | null {
  if (!(item.portion_g > 0)) return null;
  return {
    kcal: item.kcal / item.portion_g,
    protein_g: item.protein_g / item.portion_g,
    carbs_g: item.carbs_g / item.portion_g,
    fat_g: item.fat_g / item.portion_g,
  };
}

function newItem(partial: Partial<EditableItem> = {}): EditableItem {
  const base = { name: "", portion_g: 0, kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0, ...partial };
  return { key: crypto.randomUUID(), ...base, density: densityOf(base) };
}

/** Reduz e converte para JPEG no navegador: upload rápido e menos tokens de imagem. */
async function compressImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob falhou"))), "image/jpeg", 0.85),
  );
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function AddMeal(props: {
  userId: string;
  today: string;
  initialDate: string;
  initialMeal?: MealType;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>("pick");
  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [photoPath, setPhotoPath] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<FoodAnalysis | null>(null);
  const [items, setItems] = useState<EditableItem[]>([]);
  const [description, setDescription] = useState("");
  const [mealType, setMealType] = useState<MealType>(props.initialMeal ?? defaultMealType());
  const [date, setDate] = useState(props.initialDate);
  const [saving, startSaving] = useTransition();

  async function runAnalysis(path: string) {
    setStep("analyzing");
    setError(null);
    const res = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ photoPath: path, hint: hint || undefined }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(body.error ?? "Falha na análise.");
      setStep("review");
      return;
    }
    const result = body as FoodAnalysis;
    setAnalysis(result);
    setDescription(result.description);
    setItems(result.items.map((i) => newItem(i)));
    setStep("review");
  }

  async function handleFile(file: File) {
    setError(null);
    setStep("uploading");
    try {
      const blob = await compressImage(file);
      setPreviewUrl(URL.createObjectURL(blob));

      const supabase = createClient();
      if (photoPath) await supabase.storage.from("meal-photos").remove([photoPath]);
      const path = `${props.userId}/${crypto.randomUUID()}.jpg`;
      const { error: uploadError } = await supabase.storage
        .from("meal-photos")
        .upload(path, blob, { contentType: "image/jpeg" });
      if (uploadError) throw uploadError;

      setPhotoPath(path);
      await runAnalysis(path);
    } catch (e) {
      console.error(e);
      setError("Não foi possível processar a foto. Tente JPG ou PNG.");
      setStep("pick");
    }
  }

  function updateItem(key: string, patch: Partial<EditableItem>) {
    setItems((list) =>
      list.map((item) => {
        if (item.key !== key) return item;
        const next = { ...item, ...patch };
        if ("portion_g" in patch && item.density) {
          // Mudou a porção: reescala os macros proporcionalmente.
          for (const { key: k } of MACRO_FIELDS) next[k] = item.density[k] * next.portion_g;
        } else if (!("name" in patch)) {
          next.density = densityOf(next) ?? item.density;
        }
        return next;
      }),
    );
  }

  function handleSave() {
    setError(null);
    startSaving(async () => {
      const result = await saveMeal({
        eaten_on: date,
        meal_type: mealType,
        photo_path: photoPath,
        description: description.trim() || null,
        items: items
          .filter((i) => i.name.trim())
          .map(({ name, portion_g, kcal, protein_g, carbs_g, fat_g }) => ({
            name,
            portion_g: Math.max(0, portion_g),
            kcal: Math.max(0, kcal),
            protein_g: Math.max(0, protein_g),
            carbs_g: Math.max(0, carbs_g),
            fat_g: Math.max(0, fat_g),
          })),
      });
      if (result?.error) setError(result.error);
    });
  }

  const totals = sumMacros(items);
  const busy = step === "uploading" || step === "analyzing";

  return (
    <div className="space-y-5">
      <header className="flex items-center gap-3">
        <Link href="/" className="btn-ghost size-10 p-0" aria-label="Voltar">‹</Link>
        <h1 className="text-lg font-semibold">Adicionar refeição</h1>
      </header>

      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
          e.target.value = "";
        }}
      />

      {step === "pick" && !previewUrl ? (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            className="card flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 border-dashed text-text-2 hover:bg-surface-2"
          >
            <svg viewBox="0 0 24 24" className="size-12 text-accent" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
              <circle cx="12" cy="13" r="3.5" />
            </svg>
            <span className="font-medium">Tirar foto ou escolher da galeria</span>
          </button>
          <div>
            <label className="label" htmlFor="hint">Dica para a IA (opcional)</label>
            <input
              id="hint"
              value={hint}
              onChange={(e) => setHint(e.target.value)}
              placeholder="Ex.: arroz integral, frango grelhado sem óleo"
              maxLength={500}
              className="input"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setItems([newItem()]);
              setStep("review");
            }}
            className="w-full text-center text-sm text-text-2 underline-offset-4 hover:underline"
          >
            Adicionar manualmente, sem foto
          </button>
        </div>
      ) : (
        previewUrl && (
          <div className="relative overflow-hidden rounded-2xl border border-border">
            {/* eslint-disable-next-line @next/next/no-img-element -- blob: URL local */}
            <img src={previewUrl} alt="Foto da refeição" className="aspect-[4/3] w-full object-cover" />
            {busy && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/55 text-white">
                <span className="size-8 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                <span className="text-sm font-medium">
                  {step === "uploading" ? "Enviando foto…" : "Identificando alimentos…"}
                </span>
              </div>
            )}
            {!busy && (
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                className="absolute bottom-3 right-3 rounded-xl bg-black/60 px-3 py-1.5 text-xs font-medium text-white"
              >
                Trocar foto
              </button>
            )}
          </div>
        )
      )}

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger">
          <span>{error}</span>
          {photoPath && step === "review" && (
            <button type="button" onClick={() => runAnalysis(photoPath)} className="shrink-0 font-medium underline">
              Tentar de novo
            </button>
          )}
        </div>
      )}

      {step === "review" && (
        <>
          {analysis && !analysis.is_food && (
            <p className="rounded-xl bg-warn/10 px-3 py-2 text-sm text-warn">
              Não identificamos comida nessa foto. Adicione os itens manualmente ou troque a foto.
            </p>
          )}
          {analysis?.notes && (
            <p className="rounded-xl bg-surface-2 px-3 py-2 text-xs text-text-2">💡 {analysis.notes}</p>
          )}

          <div className="card space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="meal_type">Refeição</label>
                <select id="meal_type" value={mealType} onChange={(e) => setMealType(e.target.value as MealType)} className="input">
                  {MEAL_TYPES.map((m) => (
                    <option key={m.value} value={m.value}>{m.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="date">Data</label>
                <input id="date" type="date" max={props.today} value={date} onChange={(e) => setDate(e.target.value)} className="input" />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="description">Descrição</label>
              <input
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ex.: Almoço no restaurante"
                maxLength={300}
                className="input"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-baseline justify-between">
              <h2 className="font-semibold">Alimentos</h2>
              <span className="text-xs text-text-3">Ajuste a porção que os macros acompanham</span>
            </div>

            {items.map((item) => (
              <div key={item.key} className="card space-y-3 p-3">
                <div className="flex items-center gap-2">
                  <input
                    aria-label="Nome do alimento"
                    value={item.name}
                    onChange={(e) => updateItem(item.key, { name: e.target.value })}
                    placeholder="Nome do alimento"
                    className="input flex-1 font-medium"
                  />
                  {item.confidence === "low" && (
                    <span title="A IA não tem certeza sobre este item" className="shrink-0 rounded-lg bg-warn/15 px-2 py-1 text-xs text-warn">
                      incerto
                    </span>
                  )}
                  <button
                    type="button"
                    aria-label="Remover alimento"
                    onClick={() => setItems((l) => l.filter((i) => i.key !== item.key))}
                    className="shrink-0 rounded-lg p-2 text-text-3 hover:bg-surface-2 hover:text-danger"
                  >
                    ✕
                  </button>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  <NumberField
                    label="Porção g"
                    value={item.portion_g}
                    onChange={(v) => updateItem(item.key, { portion_g: v })}
                  />
                  {MACRO_FIELDS.map((f) => (
                    <NumberField
                      key={f.key}
                      label={f.label}
                      value={item[f.key]}
                      onChange={(v) => updateItem(item.key, { [f.key]: v })}
                    />
                  ))}
                </div>
              </div>
            ))}

            <button type="button" onClick={() => setItems((l) => [...l, newItem()])} className="btn-ghost w-full">
              + Adicionar alimento
            </button>
          </div>

          <div className="sticky bottom-24 z-10 card flex items-center justify-between gap-3 shadow-lg">
            <div className="text-sm tabular-nums">
              <div className="font-semibold">{fmt(totals.kcal)} kcal</div>
              <div className="text-xs text-text-3">
                P {fmt(totals.protein_g)}g · C {fmt(totals.carbs_g)}g · G {fmt(totals.fat_g)}g
              </div>
            </div>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || !items.some((i) => i.name.trim())}
              className="btn-primary"
            >
              {saving ? "Salvando…" : "Salvar refeição"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] text-text-3">{label}</span>
      <input
        type="number"
        inputMode="decimal"
        min={0}
        step="any"
        value={round1(value)}
        onChange={(e) => onChange(e.target.value === "" ? 0 : Number(e.target.value))}
        className="input px-2 py-2 text-center tabular-nums"
      />
    </label>
  );
}
