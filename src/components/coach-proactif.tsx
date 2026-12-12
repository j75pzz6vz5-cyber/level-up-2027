"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { BarChart3, MessageCircle } from "lucide-react";
import { Bouton, Card } from "@/components/ui";
import { repondreCoach } from "@/lib/actions-coach";
import { filtrer, propositions } from "@/lib/coach-proactif";
import { getDb } from "@/lib/db";
import { useBusiness, useFinances, useObjectifs, useReponsesCoach, useSeances, useVie } from "@/lib/hooks";
import type { ReponseCoach } from "@/lib/schemas";

/** Carte « Ton coach » de Mon Jour : propositions + réponses mémorisées. */
export function CoachProactif({ now }: { now: Date }) {
  const fin = useFinances();
  const biz = useBusiness();
  const vie = useVie();
  const workouts = useSeances();
  const goals = useObjectifs();
  const reponses = useReponsesCoach();
  const router = useRouter();
  if (!fin || !biz || !vie || !workouts || !goals || !reponses) return null;

  const liste = filtrer(propositions({ now, workouts, goals, ...fin, vie, ...biz }), reponses, now);
  const repondre = (id: string, r: ReponseCoach["reponse"], lien?: string) => {
    void repondreCoach(getDb(), id, r);
    if (lien) router.push(lien);
  };

  return (
    <Card
      titre="Ton coach"
      action={
        <Link href="/bilans/" className="inline-flex min-h-9 items-center gap-1 text-sm text-primary-light hover:underline">
          <BarChart3 className="size-4" /> Bilans
        </Link>
      }
    >
      {liste.length === 0 ? (
        <p className="text-sm text-muted">Rien à te proposer pour l&apos;instant. Continue sur ta lancée.</p>
      ) : (
        <ul className="flex flex-col gap-3" data-testid="coach">
          {liste.map((p) => (
            <li key={p.id} className="flex flex-col gap-2 rounded-xl bg-surface p-3">
              <p className="flex items-start gap-2 text-sm">
                <MessageCircle className="mt-0.5 size-4 shrink-0 text-primary-light" />
                <span>
                  {p.texte}
                  <span className="block text-xs text-muted">{p.raison}</span>
                </span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                <Bouton variante="primaire" className="min-h-10 px-3" onClick={() => repondre(p.id, "oui", p.lien)}>Oui, bonne idée</Bouton>
                <Bouton className="min-h-10 px-3" onClick={() => repondre(p.id, "pas_cette_semaine")}>Pas cette semaine</Bouton>
                <Bouton className="min-h-10 px-3" onClick={() => repondre(p.id, "plus_tard")}>Plus tard</Bouton>
                <Bouton variante="fantome" className="min-h-10 px-3 text-xs" onClick={() => repondre(p.id, "jamais")}>{p.jamais}</Bouton>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
