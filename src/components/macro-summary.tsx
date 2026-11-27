import { fmt } from "@/lib/nutrition";
import type { Macros, Profile } from "@/lib/types";

export function MacroSummary({ totals, profile }: { totals: Macros; profile: Profile }) {
  const remaining = profile.kcal_target - totals.kcal;
  const pct = Math.min(1, totals.kcal / profile.kcal_target);
  const over = remaining < 0;
  const r = 52;
  const circ = 2 * Math.PI * r;

  return (
    <div className="card flex items-center gap-5">
      <div className="relative size-32 shrink-0">
        <svg viewBox="0 0 120 120" className="size-full -rotate-90">
          <circle cx="60" cy="60" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="10" />
          <circle
            cx="60"
            cy="60"
            r={r}
            fill="none"
            stroke={over ? "var(--danger)" : "var(--accent)"}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={circ * (1 - pct)}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-2xl font-semibold tabular-nums">{fmt(Math.abs(remaining))}</span>
          <span className="text-xs text-text-3">{over ? "kcal acima" : "kcal restantes"}</span>
        </div>
      </div>

      <div className="flex-1 space-y-3">
        <p className="text-sm text-text-2">
          <strong className="tabular-nums text-text">{fmt(totals.kcal)}</strong> / {fmt(profile.kcal_target)} kcal
        </p>
        <MacroBar label="Proteína" value={totals.protein_g} target={profile.protein_target_g} color="bg-protein" />
        <MacroBar label="Carboidratos" value={totals.carbs_g} target={profile.carbs_target_g} color="bg-carbs" />
        <MacroBar label="Gordura" value={totals.fat_g} target={profile.fat_target_g} color="bg-fat" />
      </div>
    </div>
  );
}

function MacroBar({ label, value, target, color }: { label: string; value: number; target: number; color: string }) {
  const pct = target > 0 ? Math.min(100, (value / target) * 100) : 0;
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs">
        <span className="text-text-2">{label}</span>
        <span className="tabular-nums text-text-3">{fmt(value)} / {target}g</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
