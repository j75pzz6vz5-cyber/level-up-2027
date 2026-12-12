"use client";

import { X } from "lucide-react";
import { type ButtonHTMLAttributes, type ReactNode, useEffect, useId, useRef } from "react";

/** Petits composants d'interface partagés (design DARK PREMIUM). */

export function cx(...c: (string | false | null | undefined)[]): string {
  return c.filter(Boolean).join(" ");
}

export function Card({
  children,
  className,
  titre,
  action,
  id,
}: {
  children: ReactNode;
  className?: string;
  titre?: ReactNode;
  action?: ReactNode;
  id?: string;
}) {
  return (
    <section id={id} className={cx("rounded-2xl border border-line bg-card p-4 sm:p-5", className)}>
      {(titre || action) && (
        <header className="mb-3 flex min-h-8 items-center justify-between gap-3">
          {titre && <h2 className="text-sm font-semibold tracking-wide text-muted uppercase">{titre}</h2>}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

type Variante = "primaire" | "secondaire" | "fantome" | "danger";

export function Bouton({
  variante = "secondaire",
  className,
  children,
  type = "button",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante }) {
  return (
    <button
      type={type}
      className={cx(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50",
        variante === "primaire" && "bg-primary text-white hover:bg-primary-light active:bg-primary",
        variante === "secondaire" && "border border-line bg-surface text-fg hover:bg-card-hover",
        variante === "fantome" && "text-muted hover:bg-card-hover hover:text-fg",
        variante === "danger" && "border border-danger/40 bg-danger/10 text-danger hover:bg-danger/20",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export function BarreProgression({
  valeur,
  className,
  label,
  ton,
}: {
  valeur: number | null;
  className?: string;
  label?: string;
  ton?: "attention" | "danger";
}) {
  const pct = valeur === null ? 0 : Math.round(valeur * 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={valeur === null ? undefined : pct}
      className={cx("h-1.5 w-full overflow-hidden rounded-full bg-line", className)}
    >
      <div
        className={cx(
          "h-full rounded-full transition-[width] duration-300",
          ton === "danger" ? "bg-danger" : ton === "attention" ? "bg-warning" : valeur !== null && valeur >= 1 ? "bg-success" : "bg-primary",
        )}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

/** Anneau de progression (0 à 1). */
export function Anneau({
  valeur,
  taille = 96,
  epaisseur = 8,
  children,
}: {
  valeur: number;
  taille?: number;
  epaisseur?: number;
  children?: ReactNode;
}) {
  const r = (taille - epaisseur) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: taille, height: taille }}>
      <svg width={taille} height={taille} className="-rotate-90" aria-hidden>
        <circle cx={taille / 2} cy={taille / 2} r={r} fill="none" strokeWidth={epaisseur} className="stroke-line" />
        <circle
          cx={taille / 2}
          cy={taille / 2}
          r={r}
          fill="none"
          strokeWidth={epaisseur}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.min(1, Math.max(0, valeur)))}
          className="stroke-primary transition-[stroke-dashoffset] duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}

export function Pastille({ children, ton = "neutre" }: { children: ReactNode; ton?: "neutre" | "succes" | "attention" | "danger" | "info" }) {
  return (
    <span
      className={cx(
        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        ton === "neutre" && "bg-line text-muted",
        ton === "succes" && "bg-success/15 text-success",
        ton === "attention" && "bg-warning/15 text-warning",
        ton === "danger" && "bg-danger/15 text-danger",
        ton === "info" && "bg-primary/15 text-primary-light",
      )}
    >
      {children}
    </span>
  );
}

export function Champ({
  label,
  aide,
  children,
}: {
  label: string;
  aide?: string;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-fg">
        {label}
      </label>
      {children(id)}
      {aide && <p className="text-xs text-muted">{aide}</p>}
    </div>
  );
}

export const classeSaisie =
  "min-h-11 w-full rounded-xl border border-line bg-surface px-3 py-2 text-base text-fg placeholder:text-subtle focus:border-primary focus:outline-none sm:text-sm";

/** Panneau (bas d'écran sur mobile, centré sur ordinateur). */
export function Panneau({
  ouvert,
  onFermer,
  titre,
  children,
  pied,
}: {
  ouvert: boolean;
  onFermer: () => void;
  titre: string;
  children: ReactNode;
  pied?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ouvert) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onFermer();
    document.addEventListener("keydown", onKey);
    const precedent = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = precedent;
    };
  }, [ouvert, onFermer]);

  if (!ouvert) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div className="absolute inset-0 animate-fade-in bg-black/60 backdrop-blur-sm" onClick={onFermer} aria-hidden />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={titre}
        tabIndex={-1}
        className="relative flex max-h-[92dvh] w-full animate-sheet-in flex-col rounded-t-3xl border border-line bg-surface shadow-2xl focus:outline-none sm:max-w-lg sm:rounded-3xl"
      >
        <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
          <h2 className="text-base font-semibold">{titre}</h2>
          <button
            type="button"
            onClick={onFermer}
            className="-mr-2 inline-flex size-11 items-center justify-center rounded-xl text-muted hover:bg-card-hover hover:text-fg"
            aria-label="Fermer"
          >
            <X className="size-5" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {pied && <footer className="pb-safe border-t border-line px-5 py-3">{pied}</footer>}
      </div>
    </div>
  );
}

export function EtatVide({ icone, titre, texte, action }: { icone?: ReactNode; titre: string; texte?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-line px-4 py-6 text-center">
      {icone && <div className="text-subtle">{icone}</div>}
      <p className="text-sm font-medium text-fg">{titre}</p>
      {texte && <p className="max-w-sm text-sm text-muted">{texte}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Chargement({ texte = "Chargement…" }: { texte?: string }) {
  return (
    <div className="flex items-center gap-3 py-6 text-sm text-muted" role="status">
      <span className="size-4 animate-spin rounded-full border-2 border-line border-t-primary" />
      {texte}
    </div>
  );
}

/** Choix exclusif sous forme de boutons (perso / pro, dépense / revenu…). */
export function Choix<T extends string>({
  options,
  valeur,
  onChange,
  label,
}: {
  options: { v: T; label: string }[];
  valeur: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-xl border border-line bg-surface p-1">
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={valeur === o.v}
          onClick={() => onChange(o.v)}
          className={cx(
            "min-h-9 rounded-lg px-3 text-sm font-medium transition-colors",
            valeur === o.v ? "bg-primary text-white" : "text-muted hover:text-fg",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Champ de montant en euros (saisie libre « 12,50 »), renvoie le texte. */
export function SaisieMontant({ id, valeur, onChange, placeholder = "0,00" }: { id: string; valeur: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="relative">
      <input id={id} inputMode="decimal" autoComplete="off" className={cx(classeSaisie, "pr-8")} value={valeur} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">€</span>
    </div>
  );
}
