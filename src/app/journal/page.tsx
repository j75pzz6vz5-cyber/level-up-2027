"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { BookOpen } from "lucide-react";
import { Card, Chargement, EtatVide, Pastille } from "@/components/ui";
import { dateLongue, depuisCle } from "@/lib/dates";
import { getDb } from "@/lib/db";

/** Journal : pour l'instant, l'historique de tes rituels (priorités + bilans du soir). */
export default function Journal() {
  const jours = useLiveQuery(() => getDb().days.orderBy("date").reverse().toArray(), []);
  if (!jours) return <Chargement />;
  const remplis = jours.filter((j) => j.soir || j.priorites.length);

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">Journal</h1>
        <p className="text-sm text-muted">Tes journées, tes bilans du soir et tes priorités. L&apos;écriture libre et les photos arriveront en phase 2.</p>
      </header>
      {remplis.length === 0 ? (
        <EtatVide icone={<BookOpen className="size-6" />} titre="Ton journal est vide" texte="Fais ton premier bilan du soir depuis « Mon Jour » : il apparaîtra ici." />
      ) : (
        <ol className="flex flex-col gap-4">
          {remplis.map((j) => (
            <li key={j.date}>
              <Card titre={dateLongue(depuisCle(j.date))} action={j.soir?.humeur ? <Pastille ton="info">Humeur {j.soir.humeur}/5</Pastille> : null}>
                {j.priorites.length > 0 && (
                  <div className="mb-3">
                    <p className="mb-1 text-xs text-muted">Priorités</p>
                    <ul className="flex flex-col gap-1 text-sm">
                      {j.priorites.map((p) => (
                        <li key={p.id} className={p.fait ? "text-muted line-through" : ""}>
                          {p.fait ? "✓ " : "○ "}
                          {p.texte}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {j.soir ? (
                  <dl className="grid gap-3 text-sm sm:grid-cols-2">
                    {(
                      [
                        ["Accompli", j.soir.accompli],
                        ["Pas fait", j.soir.nonFait],
                        ["Dépenses importantes", j.soir.depenses],
                        ["Activités", j.soir.activites],
                        ["À améliorer demain", j.soir.ameliorer],
                      ] as const
                    )
                      .filter(([, v]) => v.trim())
                      .map(([k, v]) => (
                        <div key={k}>
                          <dt className="text-xs text-muted">{k}</dt>
                          <dd className="whitespace-pre-line">{v}</dd>
                        </div>
                      ))}
                  </dl>
                ) : (
                  <p className="text-sm text-subtle">Pas de bilan du soir ce jour-là.</p>
                )}
              </Card>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
