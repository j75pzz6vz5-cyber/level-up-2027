"use client";

import { useCallback, useState } from "react";
import { CalendarCheck, Check, Pencil, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { Bouton, Card, Chargement, Champ, Choix, EtatVide, Panneau, Pastille, SaisieMontant, classeSaisie, cx } from "@/components/ui";
import { useToast } from "@/components/xp-toast";
import { enregistrerAchat, marquerAchete, planifierAchat, supprimerAchat } from "@/lib/actions-vie";
import { cleJour } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { LIBELLE_CATEGORIE, MARGE_IMPREVUS, cleMoisDe, euros, libelleMois, margeMensuelle, parseMontant, proposerAchats, versSaisie } from "@/lib/finances";
import { useFinances } from "@/lib/hooks";
import { type Achat, CATEGORIES_DEPENSE, type Categorie } from "@/lib/schemas";

const PRIORITES = { 1: "Indispensable", 2: "Important", 3: "Envie" } as const;

type Ouvert = { quoi: "achat"; achat?: Achat } | { quoi: "achete"; achat: Achat } | null;

export default function Achats() {
  const { maintenant } = useApp();
  const d = useFinances();
  const [ouvert, setOuvert] = useState<Ouvert>(null);
  const fermer = useCallback(() => setOuvert(null), []);

  if (!maintenant || !d) return <Chargement />;
  const marge = margeMensuelle({ ...d, now: maintenant });
  const propositions = proposerAchats(d.achats, marge, maintenant);
  const actifs = d.achats.filter((a) => a.statut === "envie" || a.statut === "planifie").sort((a, b) => a.priorite - b.priorite);
  const faits = d.achats.filter((a) => a.statut === "achete" || a.statut === "abandonne");
  const total = actifs.reduce((s, a) => s + a.prix, 0);

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">Mes Achats</h1>
          <p className="text-sm text-muted">Je propose un mois pour chaque article, en protégeant tes charges et ton épargne. Tu décides, rien n&apos;est acheté pour toi.</p>
        </div>
        <Bouton variante="primaire" onClick={() => setOuvert({ quoi: "achat" })}>
          <Plus className="size-4" /> Article
        </Bouton>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-line bg-card p-4">
          <p className="text-xs font-medium tracking-wide text-muted uppercase">Marge mensuelle estimée</p>
          <p className={cx("mt-1 text-2xl font-semibold tabular-nums", marge !== null && marge < 0 && "text-danger")} data-testid="marge">
            {marge === null ? "Pas encore de données" : euros(marge, true)}
          </p>
          <p className="mt-1 text-xs text-muted">
            Revenus − dépenses − charges − épargne prévue, en moyenne sur tes 3 derniers mois (ou sur ce mois-ci si tu débutes). {Math.round(MARGE_IMPREVUS * 100)} % gardés pour les imprévus.
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-card p-4">
          <p className="text-xs font-medium tracking-wide text-muted uppercase">Liste en cours</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{euros(total, true)}</p>
          <p className="mt-1 text-xs text-muted">{actifs.length} article{actifs.length > 1 ? "s" : ""}</p>
        </div>
      </div>

      <Card titre="À acheter">
        {actifs.length === 0 ? (
          <EtatVide icone={<ShoppingBag className="size-6" />} titre="Ta liste est vide" texte="Ajoute ce que tu veux acheter : je te dirai quand c'est raisonnable." />
        ) : (
          <ul className="flex flex-col gap-3">
            {actifs.map((a) => {
              const p = propositions.find((x) => x.achatId === a.id);
              return (
                <li key={a.id} className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-3" data-testid="achat">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-medium">{a.nom}</p>
                      <p className="text-xs text-muted">
                        {euros(a.prix)}{a.prixMax ? ` (max ${euros(a.prixMax, true)})` : ""} · {LIBELLE_CATEGORIE[a.categorie]}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Pastille ton={a.priorite === 1 ? "info" : "neutre"}>{PRIORITES[a.priorite as 1 | 2 | 3]}</Pastille>
                      <button type="button" aria-label={`Modifier ${a.nom}`} onClick={() => setOuvert({ quoi: "achat", achat: a })} className="flex size-10 items-center justify-center rounded-lg text-subtle hover:text-fg">
                        <Pencil className="size-4" />
                      </button>
                    </div>
                  </div>
                  {a.statut === "planifie" && a.moisPrevu ? (
                    <p className="flex items-center gap-2 text-sm text-success">
                      <CalendarCheck className="size-4" /> Prévu en {libelleMois(a.moisPrevu).toLowerCase()}
                    </p>
                  ) : (
                    p && (
                      <div className="rounded-lg bg-card p-2.5">
                        <p className="text-sm">
                          {p.mois ? <>Proposition : <strong>{libelleMois(p.mois)}</strong></> : <strong>Pas de mois proposé</strong>}
                        </p>
                        <p className="mt-1 text-xs text-muted" data-testid="explication">{p.explication}</p>
                      </div>
                    )
                  )}
                  <div className="flex flex-wrap gap-2">
                    {a.statut !== "planifie" && p?.mois && (
                      <Bouton variante="primaire" onClick={() => planifierAchat(getDb(), a.id, p.mois)}>Accepter ce mois</Bouton>
                    )}
                    <label className="flex items-center gap-2 text-sm text-muted">
                      <span>Autre mois</span>
                      <input
                        type="month"
                        className={cx(classeSaisie, "w-40")}
                        min={cleMoisDe(maintenant)}
                        value={a.moisPrevu ?? ""}
                        onChange={(e) => planifierAchat(getDb(), a.id, e.target.value || null)}
                      />
                    </label>
                    <Bouton onClick={() => setOuvert({ quoi: "achete", achat: a })}>
                      <Check className="size-4" /> Acheté
                    </Bouton>
                    <Bouton variante="fantome" onClick={() => enregistrerAchat(getDb(), { statut: "abandonne" }, a.id)}>Abandonner</Bouton>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {faits.length > 0 && (
        <Card titre="Historique">
          <ul className="flex flex-col divide-y divide-line">
            {faits.map((a) => (
              <li key={a.id} className="flex items-center gap-3 py-2 text-sm">
                <span className="flex-1">{a.nom}</span>
                <Pastille ton={a.statut === "achete" ? "succes" : "neutre"}>{a.statut === "achete" ? "Acheté" : "Abandonné"}</Pastille>
                <button type="button" aria-label={`Supprimer ${a.nom}`} onClick={() => supprimerAchat(getDb(), a.id)} className="flex size-10 items-center justify-center rounded-lg text-subtle hover:text-danger">
                  <Trash2 className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Panneau ouvert={ouvert?.quoi === "achat"} onFermer={fermer} titre={ouvert?.quoi === "achat" && ouvert.achat ? "Modifier l'article" : "Nouvel article"}>
        {ouvert?.quoi === "achat" && <FormAchat achat={ouvert.achat} onTermine={fermer} />}
      </Panneau>
      <Panneau ouvert={ouvert?.quoi === "achete"} onFermer={fermer} titre="Achat effectué">
        {ouvert?.quoi === "achete" && <FormAchete achat={ouvert.achat} now={maintenant} onTermine={fermer} />}
      </Panneau>
    </div>
  );
}

function FormAchat({ achat, onTermine }: { achat?: Achat; onTermine: () => void }) {
  const [nom, setNom] = useState(achat?.nom ?? "");
  const [prix, setPrix] = useState(versSaisie(achat?.prix ?? null));
  const [prixMax, setPrixMax] = useState(versSaisie(achat?.prixMax ?? null));
  const [priorite, setPriorite] = useState(String(achat?.priorite ?? 2) as "1" | "2" | "3");
  const [categorie, setCategorie] = useState<Categorie>(achat?.categorie ?? "shopping");
  const [souhaite, setSouhaite] = useState(achat?.dateSouhaitee ?? "");
  const [erreur, setErreur] = useState<string | null>(null);
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const p = parseMontant(prix);
        const pm = prixMax.trim() ? parseMontant(prixMax) : null;
        if (!nom.trim()) return setErreur("Donne un nom à l'article.");
        if (!p) return setErreur("Indique un prix estimé.");
        await enregistrerAchat(getDb(), { nom, prix: p, prixMax: pm, priorite: Number(priorite), categorie, dateSouhaitee: souhaite || null }, achat?.id ?? null);
        onTermine();
      }}
    >
      <Champ label="Article">{(id) => <input id={id} className={classeSaisie} value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Veste en cuir" />}</Champ>
      <Champ label="Prix estimé">{(id) => <SaisieMontant id={id} valeur={prix} onChange={setPrix} />}</Champ>
      <Champ label="Prix maximum (facultatif)">{(id) => <SaisieMontant id={id} valeur={prixMax} onChange={setPrixMax} />}</Champ>
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">Priorité</span>
        <Choix label="Priorité" valeur={priorite} onChange={setPriorite} options={[{ v: "1", label: "Indispensable" }, { v: "2", label: "Important" }, { v: "3", label: "Envie" }]} />
      </div>
      <Champ label="Catégorie">
        {(id) => (
          <select id={id} className={classeSaisie} value={categorie} onChange={(e) => setCategorie(e.target.value as Categorie)}>
            {CATEGORIES_DEPENSE.map((c) => <option key={c} value={c}>{LIBELLE_CATEGORIE[c]}</option>)}
          </select>
        )}
      </Champ>
      <Champ label="Mois souhaité (facultatif)">{(id) => <input id={id} type="month" className={classeSaisie} value={souhaite} onChange={(e) => setSouhaite(e.target.value)} />}</Champ>
      {erreur && <p role="alert" className="text-sm text-danger">{erreur}</p>}
      <Bouton variante="primaire" type="submit">Enregistrer</Bouton>
      {achat && (
        <Bouton variante="danger" onClick={async () => { await supprimerAchat(getDb(), achat.id); onTermine(); }}>
          <Trash2 className="size-4" /> Supprimer
        </Bouton>
      )}
    </form>
  );
}

function FormAchete({ achat, now, onTermine }: { achat: Achat; now: Date; onTermine: () => void }) {
  const [prix, setPrix] = useState(versSaisie(achat.prix));
  const [date, setDate] = useState(cleJour(now));
  const [erreur, setErreur] = useState<string | null>(null);
  const toast = useToast();
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const p = parseMontant(prix);
        if (!p) return setErreur("Indique le prix payé.");
        await marquerAchete(getDb(), achat.id, p, date);
        toast("Achat enregistré dans tes dépenses perso");
        onTermine();
      }}
    >
      <p className="text-sm text-muted">La dépense sera ajoutée à tes finances perso ({LIBELLE_CATEGORIE[achat.categorie]}).</p>
      <Champ label="Prix payé">{(id) => <SaisieMontant id={id} valeur={prix} onChange={setPrix} />}</Champ>
      <Champ label="Date">{(id) => <input id={id} type="date" className={classeSaisie} value={date} max={cleJour(now)} onChange={(e) => setDate(e.target.value)} />}</Champ>
      {erreur && <p role="alert" className="text-sm text-danger">{erreur}</p>}
      <Bouton variante="primaire" type="submit">Confirmer l&apos;achat</Bouton>
    </form>
  );
}
