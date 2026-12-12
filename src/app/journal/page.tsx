"use client";

import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { BookOpen, Trash2 } from "lucide-react";
import { Bouton, Card, Chargement, EtatVide, Pastille, classeSaisie } from "@/components/ui";
import { ajouterNoteJournal, supprimerNoteJournal } from "@/lib/actions-sport";
import { useNotesJournal } from "@/lib/hooks";
import { dateLongue, depuisCle } from "@/lib/dates";
import { getDb } from "@/lib/db";

/** Journal : pour l'instant, l'historique de tes rituels (priorités + bilans du soir). */
export default function Journal() {
  const jours = useLiveQuery(() => getDb().days.orderBy("date").reverse().toArray(), []);
  const notes = useNotesJournal();
  const [texte, setTexte] = useState("");
  if (!jours || !notes) return <Chargement />;
  const remplis = jours.filter((j) => j.soir || j.priorites.length);
  const dates = [...new Set([...remplis.map((j) => j.date), ...notes.map((n) => n.date)])].sort().reverse();

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">Journal</h1>
        <p className="text-sm text-muted">Tes notes, tes bilans du soir et tes priorités, jour par jour.</p>
      </header>
      <Card titre="Écrire aujourd'hui">
        <form
          className="flex flex-col gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!texte.trim()) return;
            await ajouterNoteJournal(getDb(), texte);
            setTexte("");
          }}
        >
          <textarea className={`${classeSaisie} min-h-24`} value={texte} onChange={(e) => setTexte(e.target.value)} maxLength={5000} placeholder="Une idée, un ressenti, un souvenir…" aria-label="Nouvelle note" />
          <Bouton type="submit" variante="primaire" className="self-end" disabled={!texte.trim()}>Ajouter au journal</Bouton>
        </form>
      </Card>
      {dates.length === 0 ? (
        <EtatVide icone={<BookOpen className="size-6" />} titre="Ton journal est vide" texte="Fais ton premier bilan du soir depuis « Mon Jour » : il apparaîtra ici." />
      ) : (
        <ol className="flex flex-col gap-4">
          {dates.map((date) => {
            const j = remplis.find((x) => x.date === date) ?? { date, priorites: [], soir: null };
            const notesJour = notes.filter((n) => n.date === date);
            return (
            <li key={date}>
              <Card titre={dateLongue(depuisCle(date))} action={j.soir?.humeur ? <Pastille ton="info">Humeur {j.soir.humeur}/5</Pastille> : null}>
                {notesJour.length > 0 && (
                  <ul className="mb-3 flex flex-col gap-2">
                    {notesJour.map((n) => (
                      <li key={n.id} className="flex items-start gap-2 rounded-xl bg-surface px-3 py-2">
                        <p className="flex-1 text-sm whitespace-pre-line">{n.texte}</p>
                        <button type="button" onClick={() => supprimerNoteJournal(getDb(), n.id)} aria-label="Supprimer la note" className="flex size-9 shrink-0 items-center justify-center text-subtle hover:text-danger">
                          <Trash2 className="size-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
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
                ) : notesJour.length === 0 ? (
                  <p className="text-sm text-subtle">Pas de bilan du soir ce jour-là.</p>
                ) : null}
              </Card>
            </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
