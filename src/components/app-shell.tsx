"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { CloudOff, MoreHorizontal, RefreshCw } from "lucide-react";
import { ESPACES, NAV_MOBILE, espaceActif } from "@/lib/spaces";
import { compteurAnnee, libelleCompteur } from "@/lib/year";
import { Anneau, Chargement, Panneau, cx } from "./ui";
import { useAnneeCible, useApp, useHorsLigne } from "./app-provider";

function estActif(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname === href.replace(/\/$/, "") || pathname.startsWith(href);
}

function CompteurEntete({ compact = false }: { compact?: boolean }) {
  const { maintenant } = useApp();
  const annee = useAnneeCible();
  if (!maintenant) return <div className={compact ? "h-9" : "h-14"} />;
  const c = compteurAnnee(maintenant, annee);
  const valeur = c.phase === "avant" ? 0 : c.progression;
  return (
    <div className="flex items-center gap-3" aria-label={libelleCompteur(c)}>
      <Anneau valeur={valeur} taille={compact ? 34 : 44} epaisseur={compact ? 4 : 5}>
        <span className={cx("font-semibold text-fg", compact ? "text-[9px]" : "text-[11px]")}>
          {c.phase === "avant" ? "J-" + c.jours : `${Math.round(valeur * 100)}%`}
        </span>
      </Anneau>
      <div className="leading-tight">
        <p className={cx("font-medium text-fg", compact ? "text-xs" : "text-sm")}>{libelleCompteur(c)}</p>
        {!compact && <p className="text-xs text-muted">Objectif {annee}</p>}
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { etat, erreur } = useApp();
  const horsLigne = useHorsLigne();
  const [plus, setPlus] = useState(false);
  const [majDispo, setMajDispo] = useState(false);
  const actif = espaceActif(pathname);

  // Nouvelle version de l'app installée en arrière-plan → proposer de recharger.
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const avait = !!navigator.serviceWorker.controller;
    const onChange = () => avait && setMajDispo(true);
    navigator.serviceWorker.addEventListener("controllerchange", onChange);
    return () => navigator.serviceWorker.removeEventListener("controllerchange", onChange);
  }, []);

  const mobile = ESPACES.filter((e) => NAV_MOBILE.includes(e.slug));
  const plusActif = !!actif && !NAV_MOBILE.includes(actif.slug);

  return (
    <div className="min-h-dvh bg-fond text-fg lg:grid lg:grid-cols-[264px_1fr]">
      {/* Barre latérale (ordinateur) */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface lg:flex">
        <div className="flex items-center gap-3 px-5 pt-6 pb-5">
          <Logo />
          <div>
            <p className="text-sm font-semibold tracking-tight">Level Up 2027</p>
            <p className="text-xs text-muted">Ta progression, chaque jour</p>
          </div>
        </div>
        <div className="mx-4 mb-4 rounded-xl border border-line bg-card px-3 py-3">
          <CompteurEntete />
        </div>
        <nav className="flex-1 overflow-y-auto px-3 pb-4" aria-label="Espaces">
          <ul className="flex flex-col gap-0.5">
            {ESPACES.map((e) => {
              const on = estActif(pathname, e.href);
              const Icone = e.icone;
              return (
                <li key={e.href}>
                  <Link
                    href={e.href}
                    aria-current={on ? "page" : undefined}
                    className={cx(
                      "flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm transition-colors",
                      on ? "bg-primary/12 font-medium text-fg" : "text-muted hover:bg-card hover:text-fg",
                    )}
                  >
                    <Icone className={cx("size-4.5", on ? "text-primary-light" : "")} />
                    <span className="flex-1">{e.nom}</span>
                    {e.phase > 1 && <span className="text-[10px] text-subtle">Phase {e.phase}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>

      <div className="flex min-w-0 flex-col">
        {/* En-tête (mobile) */}
        <header className="pt-safe sticky top-0 z-30 border-b border-line bg-fond/85 backdrop-blur-md lg:hidden">
          <div className="flex h-14 items-center justify-between gap-3 px-4">
            <div className="flex items-center gap-2.5">
              <Logo petit />
              <span className="text-base font-semibold">{actif?.nom ?? "Level Up"}</span>
            </div>
            <CompteurEntete compact />
          </div>
        </header>

        {horsLigne && (
          <div role="status" className="flex items-center gap-2 border-b border-warning/30 bg-warning/10 px-4 py-2 text-sm text-warning">
            <CloudOff className="size-4" /> Hors ligne — tout continue de fonctionner, tes données restent sur cet appareil.
          </div>
        )}
        {majDispo && (
          <div role="status" className="flex items-center justify-between gap-3 border-b border-primary/30 bg-primary/10 px-4 py-2 text-sm text-primary-light">
            <span>Une nouvelle version de l&apos;app est prête.</span>
            <button type="button" className="inline-flex min-h-9 items-center gap-1.5 font-medium" onClick={() => location.reload()}>
              <RefreshCw className="size-4" /> Recharger
            </button>
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-28 sm:px-6 lg:px-10 lg:pt-8 lg:pb-12">
          {etat === "chargement" && <Chargement texte="Ouverture de tes données…" />}
          {etat === "erreur" && (
            <div className="rounded-2xl border border-danger/40 bg-danger/10 p-5 text-sm text-danger" role="alert">
              {erreur}
            </div>
          )}
          {etat === "pret" && children}
        </main>

        {/* Barre du bas (mobile) */}
        <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur-md lg:hidden" aria-label="Navigation principale">
          <ul className="grid grid-cols-5">
            {mobile.map((e) => {
              const on = estActif(pathname, e.href);
              const Icone = e.icone;
              return (
                <li key={e.href}>
                  <Link
                    href={e.href}
                    aria-current={on ? "page" : undefined}
                    className={cx("flex min-h-14 flex-col items-center justify-center gap-1 text-[11px]", on ? "text-primary-light" : "text-muted")}
                  >
                    <Icone className="size-5" />
                    {e.court}
                  </Link>
                </li>
              );
            })}
            <li>
              <button
                type="button"
                onClick={() => setPlus(true)}
                className={cx("flex min-h-14 w-full flex-col items-center justify-center gap-1 text-[11px]", plusActif ? "text-primary-light" : "text-muted")}
              >
                <MoreHorizontal className="size-5" />
                Plus
              </button>
            </li>
          </ul>
        </nav>
      </div>

      <Panneau ouvert={plus} onFermer={() => setPlus(false)} titre="Tous les espaces">
        <ul className="grid grid-cols-2 gap-2 pb-2">
          {ESPACES.map((e) => {
            const Icone = e.icone;
            const on = estActif(pathname, e.href);
            return (
              <li key={e.href}>
                <Link
                  href={e.href}
                  onClick={() => setPlus(false)}
                  className={cx(
                    "flex min-h-16 flex-col justify-center gap-1 rounded-xl border px-3 py-2",
                    on ? "border-primary/50 bg-primary/10" : "border-line bg-card hover:bg-card-hover",
                  )}
                >
                  <span className="flex items-center gap-2 text-sm font-medium">
                    <Icone className="size-4 text-primary-light" /> {e.nom}
                  </span>
                  {e.phase > 1 && <span className="text-[11px] text-subtle">Arrive en phase {e.phase}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      </Panneau>
    </div>
  );
}

function Logo({ petit = false }: { petit?: boolean }) {
  return (
    <svg viewBox="0 0 64 64" className={petit ? "size-7" : "size-9"} aria-hidden>
      <rect width="64" height="64" rx="16" className="fill-card" />
      <path d="M18 40 L32 26 L46 40" fill="none" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" className="stroke-primary" />
      <path d="M24 48 L40 48" strokeWidth="5" strokeLinecap="round" className="stroke-primary-light" />
    </svg>
  );
}
