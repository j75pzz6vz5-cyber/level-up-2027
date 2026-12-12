"use client";

import { useCallback, useState } from "react";
import { Pencil, Plus, Shirt, ShoppingBag, Trash2 } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { BarreProgression, Bouton, Card, Chargement, Champ, Choix, EtatVide, Panneau, Pastille, SaisieMontant, classeSaisie, cx } from "@/components/ui";
import { useToast } from "@/components/xp-toast";
import { enregistrerTenue, enregistrerVetement, supprimerTenue, supprimerVetement, vetementVersAchats } from "@/lib/actions-vie";
import { getDb } from "@/lib/db";
import { cleMoisDe, etatBudget, euros, parseMontant, versSaisie } from "@/lib/finances";
import { useDressing, useFinances } from "@/lib/hooks";
import { type Tenue, TYPES_VETEMENT, type Vetement } from "@/lib/schemas";

const LIBELLE_TYPE: Record<Vetement["type"], string> = {
  haut: "Hauts", bas: "Bas", chaussures: "Chaussures", veste: "Vestes", sport: "Sport", accessoire: "Accessoires",
};

type Ouvert = { quoi: "vetement"; v?: Vetement; manquant?: boolean } | { quoi: "tenue"; t?: Tenue } | null;

export default function Style() {
  const { maintenant } = useApp();
  const dr = useDressing();
  const fin = useFinances();
  const [onglet, setOnglet] = useState<"dressing" | "manquants" | "tenues">("dressing");
  const [ouvert, setOuvert] = useState<Ouvert>(null);
  const fermer = useCallback(() => setOuvert(null), []);
  const toast = useToast();

  if (!maintenant || !dr || !fin) return <Chargement />;
  const mois = cleMoisDe(maintenant);
  const possedes = dr.vetements.filter((v) => v.statut === "possede");
  const manquants = dr.vetements.filter((v) => v.statut === "manquant");
  const depenseMois = fin.transactions.filter((t) => t.espace === "perso" && t.sens === "depense" && t.categorie === "vetements" && t.date.startsWith(mois)).reduce((s, t) => s + t.montant, 0);
  const budget = fin.budgets.find((b) => b.id === "perso:vetements");
  const etat = budget ? etatBudget(budget, fin.transactions, mois, maintenant) : null;

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">Style & Dressing</h1>
          <p className="text-sm text-muted">Ce que tu as, ce qui manque, et tes tenues.</p>
        </div>
        <Bouton variante="primaire" onClick={() => (onglet === "tenues" ? setOuvert({ quoi: "tenue" }) : setOuvert({ quoi: "vetement", manquant: onglet === "manquants" }))}>
          <Plus className="size-4" /> {onglet === "tenues" ? "Tenue" : onglet === "manquants" ? "Vêtement manquant" : "Vêtement"}
        </Bouton>
      </header>

      <Card titre="Budget vêtements du mois">
        <p className="text-2xl font-semibold tabular-nums">
          {euros(depenseMois, true)}
          {budget && <span className="text-base font-normal text-muted"> / {euros(budget.plafond, true)}</span>}
        </p>
        {etat && <BarreProgression className="mt-2" valeur={Math.min(1, etat.part)} label="Budget vêtements" ton={etat.seuil === 100 ? "danger" : etat.seuil >= 70 ? "attention" : undefined} />}
        {!budget && <p className="mt-1 text-xs text-muted">Fixe un budget « Vêtements » dans Finances pour suivre ton plafond.</p>}
      </Card>

      <Choix
        label="Section"
        valeur={onglet}
        onChange={setOnglet}
        options={[{ v: "dressing", label: `Dressing (${possedes.length})` }, { v: "manquants", label: `Manquants (${manquants.length})` }, { v: "tenues", label: `Tenues (${dr.tenues.length})` }]}
      />

      {onglet === "dressing" &&
        (possedes.length === 0 ? (
          <EtatVide icone={<Shirt className="size-6" />} titre="Ton dressing est vide" texte="Ajoute tes pièces principales pour composer des tenues." />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {TYPES_VETEMENT.filter((t) => possedes.some((v) => v.type === t)).map((t) => (
              <Card key={t} titre={LIBELLE_TYPE[t]}>
                <ul className="flex flex-col gap-1">
                  {possedes.filter((v) => v.type === t).map((v) => (
                    <LigneVetement key={v.id} v={v} onModifier={() => setOuvert({ quoi: "vetement", v })} />
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        ))}

      {onglet === "manquants" && (
        <Card titre="Pièces qui manquent">
          {manquants.length === 0 ? (
            <p className="text-sm text-muted">Note les pièces qui te manquent : tu pourras les envoyer dans Mes Achats en un geste.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {manquants.map((v) => (
                <li key={v.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-surface p-2 pl-3">
                  <button type="button" className="min-h-11 flex-1 text-left" onClick={() => setOuvert({ quoi: "vetement", v })}>
                    <span className="block text-sm font-medium">{v.nom}</span>
                    <span className="text-xs text-muted">{LIBELLE_TYPE[v.type]}{v.prix ? ` · ~${euros(v.prix, true)}` : ""}</span>
                  </button>
                  <Bouton
                    onClick={async () => {
                      try {
                        await vetementVersAchats(getDb(), v.id);
                        toast("Ajouté à Mes Achats");
                      } catch (e) {
                        toast(e instanceof Error ? e.message : "Impossible");
                      }
                    }}
                  >
                    <ShoppingBag className="size-4" /> Vers Mes Achats
                  </Bouton>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {onglet === "tenues" &&
        (dr.tenues.length === 0 ? (
          <EtatVide icone={<Shirt className="size-6" />} titre="Aucune tenue" texte="Compose une tenue à partir de ton dressing (travail, sortie, sport…)." />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {dr.tenues.map((t) => (
              <Card key={t.id} titre={t.nom} action={<button type="button" aria-label={`Modifier ${t.nom}`} onClick={() => setOuvert({ quoi: "tenue", t })} className="flex size-10 items-center justify-center rounded-lg text-subtle hover:text-fg"><Pencil className="size-4" /></button>}>
                {t.occasion && <Pastille ton="info">{t.occasion}</Pastille>}
                <ul className="mt-2 flex flex-wrap gap-2">
                  {t.vetementIds.map((id) => dr.vetements.find((v) => v.id === id)).filter(Boolean).map((v) => (
                    <li key={v!.id} className="rounded-lg bg-surface px-2 py-1 text-sm">{v!.nom}</li>
                  ))}
                </ul>
                {t.note && <p className="mt-2 text-xs text-muted">{t.note}</p>}
              </Card>
            ))}
          </div>
        ))}

      <Panneau ouvert={ouvert?.quoi === "vetement"} onFermer={fermer} titre={ouvert?.quoi === "vetement" && ouvert.v ? "Modifier" : "Nouveau vêtement"}>
        {ouvert?.quoi === "vetement" && <FormVetement v={ouvert.v} manquant={ouvert.manquant} onTermine={fermer} />}
      </Panneau>
      <Panneau ouvert={ouvert?.quoi === "tenue"} onFermer={fermer} titre={ouvert?.quoi === "tenue" && ouvert.t ? "Modifier la tenue" : "Nouvelle tenue"}>
        {ouvert?.quoi === "tenue" && <FormTenue t={ouvert.t} vetements={possedes} onTermine={fermer} />}
      </Panneau>
    </div>
  );
}

function LigneVetement({ v, onModifier }: { v: Vetement; onModifier: () => void }) {
  return (
    <li>
      <button type="button" onClick={onModifier} className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-2 text-left hover:bg-card-hover">
        <span className="text-sm">{v.nom}</span>
        {v.couleur && <span className="text-xs text-muted">{v.couleur}</span>}
      </button>
    </li>
  );
}

function FormVetement({ v, manquant, onTermine }: { v?: Vetement; manquant?: boolean; onTermine: () => void }) {
  const [nom, setNom] = useState(v?.nom ?? "");
  const [type, setType] = useState<Vetement["type"]>(v?.type ?? "haut");
  const [couleur, setCouleur] = useState(v?.couleur ?? "");
  const [statut, setStatut] = useState<Vetement["statut"]>(v?.statut ?? (manquant ? "manquant" : "possede"));
  const [prix, setPrix] = useState(versSaisie(v?.prix ?? null));
  const [erreur, setErreur] = useState<string | null>(null);
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!nom.trim()) return setErreur("Donne un nom.");
        const p = prix.trim() ? parseMontant(prix) : null;
        await enregistrerVetement(getDb(), { nom, type, couleur, statut, prix: p }, v?.id ?? null);
        onTermine();
      }}
    >
      <Choix label="Statut" valeur={statut} onChange={setStatut} options={[{ v: "possede", label: "Je l'ai" }, { v: "manquant", label: "Il me manque" }]} />
      <Champ label="Nom">{(id) => <input id={id} className={classeSaisie} value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Chemise blanche" />}</Champ>
      <Champ label="Type">
        {(id) => (
          <select id={id} className={classeSaisie} value={type} onChange={(e) => setType(e.target.value as Vetement["type"])}>
            {TYPES_VETEMENT.map((t) => <option key={t} value={t}>{LIBELLE_TYPE[t]}</option>)}
          </select>
        )}
      </Champ>
      <Champ label="Couleur (facultatif)">{(id) => <input id={id} className={classeSaisie} value={couleur} onChange={(e) => setCouleur(e.target.value)} />}</Champ>
      <Champ label={statut === "manquant" ? "Prix estimé" : "Prix (facultatif)"}>{(id) => <SaisieMontant id={id} valeur={prix} onChange={setPrix} />}</Champ>
      {erreur && <p role="alert" className="text-sm text-danger">{erreur}</p>}
      <Bouton variante="primaire" type="submit">Enregistrer</Bouton>
      {v && (
        <Bouton variante="danger" onClick={async () => { await supprimerVetement(getDb(), v.id); onTermine(); }}>
          <Trash2 className="size-4" /> Supprimer
        </Bouton>
      )}
    </form>
  );
}

function FormTenue({ t, vetements, onTermine }: { t?: Tenue; vetements: Vetement[]; onTermine: () => void }) {
  const [nom, setNom] = useState(t?.nom ?? "");
  const [occasion, setOccasion] = useState(t?.occasion ?? "");
  const [ids, setIds] = useState<string[]>(t?.vetementIds ?? []);
  const [erreur, setErreur] = useState<string | null>(null);
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!nom.trim()) return setErreur("Donne un nom à la tenue.");
        await enregistrerTenue(getDb(), { nom, occasion, vetementIds: ids }, t?.id ?? null);
        onTermine();
      }}
    >
      <Champ label="Nom">{(id) => <input id={id} className={classeSaisie} value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Rendez-vous client" />}</Champ>
      <Champ label="Occasion (facultatif)">{(id) => <input id={id} className={classeSaisie} value={occasion} onChange={(e) => setOccasion(e.target.value)} placeholder="Travail, soirée, sport…" />}</Champ>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">Pièces</legend>
        {vetements.length === 0 && <p className="text-sm text-muted">Ajoute d&apos;abord des vêtements à ton dressing.</p>}
        <div className="flex flex-wrap gap-2">
          {vetements.map((v) => {
            const pris = ids.includes(v.id);
            return (
              <button
                key={v.id}
                type="button"
                aria-pressed={pris}
                onClick={() => setIds(pris ? ids.filter((x) => x !== v.id) : [...ids, v.id])}
                className={cx("min-h-11 rounded-xl border px-3 text-sm", pris ? "border-primary bg-primary/15 text-fg" : "border-line text-muted")}
              >
                {v.nom}
              </button>
            );
          })}
        </div>
      </fieldset>
      {erreur && <p role="alert" className="text-sm text-danger">{erreur}</p>}
      <Bouton variante="primaire" type="submit">Enregistrer</Bouton>
      {t && (
        <Bouton variante="danger" onClick={async () => { await supprimerTenue(getDb(), t.id); onTermine(); }}>
          <Trash2 className="size-4" /> Supprimer
        </Bouton>
      )}
    </form>
  );
}
