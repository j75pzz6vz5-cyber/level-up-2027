"use client";

import { useCallback, useState } from "react";
import { Check, Heart, MapPin, Pencil, Phone, Plus, Trash2 } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { Bouton, Card, Chargement, Champ, Choix, EtatVide, Panneau, Pastille, SaisieMontant, classeSaisie } from "@/components/ui";
import { contactPris, enregistrerVie, supprimerVie } from "@/lib/actions-vie";
import { dateCourte, depuisCle } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { euros, parseMontant, versSaisie } from "@/lib/finances";
import { useVie } from "@/lib/hooks";
import { TYPES_VIE, type VieItem } from "@/lib/schemas";
import { LIBELLE_TYPE_VIE, prochainsPrevus, relationsAContacter } from "@/lib/vie";

type Type = VieItem["type"];
const STATUTS: Record<VieItem["statut"], string> = { idee: "Idée", prevu: "Prévu", fait: "Fait" };

export default function Vie() {
  const { maintenant } = useApp();
  const items = useVie();
  const [type, setType] = useState<Type>("voyage");
  const [ouvert, setOuvert] = useState<{ item?: VieItem } | null>(null);
  const fermer = useCallback(() => setOuvert(null), []);

  if (!maintenant || !items) return <Chargement />;
  const aContacter = relationsAContacter(items, maintenant);
  const prochains = prochainsPrevus(items, maintenant).slice(0, 3);
  const liste = items
    .filter((i) => i.type === type)
    .sort((a, b) => (a.statut === "fait" ? 1 : 0) - (b.statut === "fait" ? 1 : 0) || (a.date ?? "9").localeCompare(b.date ?? "9"));

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">Vie personnelle</h1>
          <p className="text-sm text-muted">Voyages, expériences, choses à vivre, les gens qui comptent et tes souvenirs.</p>
        </div>
        <Bouton variante="primaire" onClick={() => setOuvert({})}>
          <Plus className="size-4" /> Ajouter
        </Bouton>
      </header>

      {(aContacter.length > 0 || prochains.length > 0) && (
        <div className="grid gap-4 md:grid-cols-2">
          {prochains.length > 0 && (
            <Card titre="Bientôt">
              <ul className="flex flex-col gap-2">
                {prochains.map(({ item, dans }) => (
                  <li key={item.id} className="flex items-center justify-between gap-2 text-sm">
                    <span className="font-medium">{item.titre}</span>
                    <Pastille ton="info">{dans === 0 ? "Aujourd'hui" : `Dans ${dans} j`}</Pastille>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {aContacter.length > 0 && (
            <Card titre="Prendre des nouvelles">
              <ul className="flex flex-col gap-2">
                {aContacter.map(({ item, jours }) => (
                  <li key={item.id} className="flex items-center gap-2">
                    <span className="flex-1 text-sm">
                      <span className="font-medium">{item.titre}</span>
                      <span className="block text-xs text-muted">{jours === null ? "Pas encore noté" : `Dernier contact il y a ${jours} jours`}</span>
                    </span>
                    <Bouton onClick={() => contactPris(getDb(), item.id)}>
                      <Phone className="size-4" /> C&apos;est fait
                    </Bouton>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}

      <div className="-mx-1 overflow-x-auto px-1">
        <Choix label="Catégorie" valeur={type} onChange={setType} options={TYPES_VIE.map((t) => ({ v: t, label: LIBELLE_TYPE_VIE[t] }))} />
      </div>

      <Card titre={LIBELLE_TYPE_VIE[type]}>
        {liste.length === 0 ? (
          <EtatVide icone={<Heart className="size-6" />} titre="Rien ici pour l'instant" texte={AIDE[type]} />
        ) : (
          <ul className="flex flex-col gap-2">
            {liste.map((i) => (
              <li key={i.id} className="flex items-center gap-2 rounded-xl bg-surface p-2 pl-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{i.titre}</p>
                  <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
                    {i.lieu && <span className="inline-flex items-center gap-1"><MapPin className="size-3" /> {i.lieu}</span>}
                    {i.date && <span>{type === "relation" ? "Dernier contact " : ""}{dateCourte(depuisCle(i.date))}</span>}
                    {i.budget !== null && <span>{euros(i.budget, true)}</span>}
                  </p>
                </div>
                {type !== "relation" && type !== "souvenir" && <Pastille ton={i.statut === "fait" ? "succes" : i.statut === "prevu" ? "info" : "neutre"}>{STATUTS[i.statut]}</Pastille>}
                {type !== "relation" && type !== "souvenir" && i.statut !== "fait" && (
                  <button type="button" aria-label={`Marquer ${i.titre} comme fait`} onClick={() => enregistrerVie(getDb(), { statut: "fait" }, i.id)} className="flex size-10 items-center justify-center rounded-lg text-subtle hover:text-success">
                    <Check className="size-4" />
                  </button>
                )}
                <button type="button" aria-label={`Modifier ${i.titre}`} onClick={() => setOuvert({ item: i })} className="flex size-10 items-center justify-center rounded-lg text-subtle hover:text-fg">
                  <Pencil className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Panneau ouvert={!!ouvert} onFermer={fermer} titre={ouvert?.item ? "Modifier" : "Ajouter"}>
        {ouvert && <FormVie key={ouvert.item?.id ?? "nouveau"} item={ouvert.item} typeDefaut={type} onTermine={fermer} />}
      </Panneau>
    </div>
  );
}

const AIDE: Record<Type, string> = {
  voyage: "Exemple : New York, Lisbonne… Lie-le à un objectif d'épargne dans Finances.",
  experience: "Un saut en parachute, un concert, un cours de cuisine…",
  bucket: "Ce que tu veux vivre au moins une fois.",
  relation: "Les personnes à qui tu veux donner des nouvelles régulièrement.",
  souvenir: "Un moment à garder : date, lieu, quelques mots.",
};

function FormVie({ item, typeDefaut, onTermine }: { item?: VieItem; typeDefaut: Type; onTermine: () => void }) {
  const [type, setType] = useState<Type>(item?.type ?? typeDefaut);
  const [titre, setTitre] = useState(item?.titre ?? "");
  const [date, setDate] = useState(item?.date ?? "");
  const [lieu, setLieu] = useState(item?.lieu ?? "");
  const [budget, setBudget] = useState(versSaisie(item?.budget ?? null));
  const [statut, setStatut] = useState<VieItem["statut"]>(item?.statut ?? "idee");
  const [frequence, setFrequence] = useState(String(item?.frequenceJours ?? 14));
  const [note, setNote] = useState(item?.note ?? "");
  const [erreur, setErreur] = useState<string | null>(null);
  const relation = type === "relation";
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!titre.trim()) return setErreur(relation ? "Indique un prénom." : "Donne un titre.");
        await enregistrerVie(
          getDb(),
          {
            type, titre, date: date || null, lieu, note,
            budget: budget.trim() ? parseMontant(budget) : null,
            statut: type === "souvenir" ? "fait" : statut,
            frequenceJours: relation ? Number(frequence) || null : null,
          },
          item?.id ?? null,
        );
        onTermine();
      }}
    >
      <Champ label="Catégorie">
        {(id) => (
          <select id={id} className={classeSaisie} value={type} onChange={(e) => setType(e.target.value as Type)}>
            {TYPES_VIE.map((t) => <option key={t} value={t}>{LIBELLE_TYPE_VIE[t]}</option>)}
          </select>
        )}
      </Champ>
      <Champ label={relation ? "Prénom" : "Titre"}>{(id) => <input id={id} className={classeSaisie} value={titre} onChange={(e) => setTitre(e.target.value)} />}</Champ>
      {!relation && type !== "souvenir" && (
        <Choix label="Statut" valeur={statut} onChange={setStatut} options={[{ v: "idee", label: "Idée" }, { v: "prevu", label: "Prévu" }, { v: "fait", label: "Fait" }]} />
      )}
      <Champ label={relation ? "Dernier contact" : "Date"}>{(id) => <input id={id} type="date" className={classeSaisie} value={date} onChange={(e) => setDate(e.target.value)} />}</Champ>
      {relation ? (
        <Champ label="Prendre des nouvelles tous les … jours">{(id) => <input id={id} type="number" min={1} max={365} className={classeSaisie} value={frequence} onChange={(e) => setFrequence(e.target.value)} />}</Champ>
      ) : (
        <>
          <Champ label="Lieu (facultatif)">{(id) => <input id={id} className={classeSaisie} value={lieu} onChange={(e) => setLieu(e.target.value)} />}</Champ>
          {type !== "souvenir" && <Champ label="Budget estimé (facultatif)">{(id) => <SaisieMontant id={id} valeur={budget} onChange={setBudget} />}</Champ>}
        </>
      )}
      <Champ label="Notes">{(id) => <textarea id={id} rows={3} className={classeSaisie} value={note} onChange={(e) => setNote(e.target.value)} />}</Champ>
      {erreur && <p role="alert" className="text-sm text-danger">{erreur}</p>}
      <Bouton variante="primaire" type="submit">Enregistrer</Bouton>
      {item && (
        <Bouton variante="danger" onClick={async () => { await supprimerVie(getDb(), item.id); onTermine(); }}>
          <Trash2 className="size-4" /> Supprimer
        </Bouton>
      )}
    </form>
  );
}
