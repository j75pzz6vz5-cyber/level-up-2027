"use client";

import { useCallback, useState } from "react";
import { AlertTriangle, Check, ChevronLeft, ChevronRight, PiggyBank, Plus, Receipt, Trash2 } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { BarreProgression, Bouton, Card, Chargement, Champ, Choix, EtatVide, Panneau, Pastille, SaisieMontant, classeSaisie, cx } from "@/components/ui";
import { texteXp, useToast } from "@/components/xp-toast";
import {
  ajouterTransaction, annulerPaiementCharge, definirBudget, enregistrerCharge, enregistrerEpargne, enregistrerVersement,
  marquerAlerteVue, payerCharge, supprimerBudget, supprimerCharge, supprimerEpargne, supprimerTransaction, supprimerVersement,
} from "@/lib/actions-vie";
import { cleJour, dateCourte, depuisCle } from "@/lib/dates";
import { getDb } from "@/lib/db";
import {
  LIBELLE_CATEGORIE, ajouterMois, argentDisponible, calculEpargne, chargesDuMois, cleMoisDe, etatBudget, euros, libelleMois,
  parseMontant, suggererCategorie, versSaisie,
} from "@/lib/finances";
import { useFinances } from "@/lib/hooks";
import {
  CATEGORIES_DEPENSE, CATEGORIES_REVENU, type Categorie, type ChargeFixe, type Epargne, type EspaceFinance, type Transaction,
} from "@/lib/schemas";

type Donnees = NonNullable<ReturnType<typeof useFinances>>;
type Ouvert =
  | { quoi: "operation" }
  | { quoi: "budget" }
  | { quoi: "charge"; charge?: ChargeFixe }
  | { quoi: "epargne"; epargne?: Epargne }
  | { quoi: "versement"; epargne: Epargne }
  | null;

export default function Finances() {
  const { maintenant } = useApp();
  const d = useFinances();
  const [espace, setEspace] = useState<EspaceFinance>("perso");
  const [decalage, setDecalage] = useState(0);
  const [ouvert, setOuvert] = useState<Ouvert>(null);
  const fermer = useCallback(() => setOuvert(null), []);

  if (!maintenant || !d) return <Chargement />;
  const mois = ajouterMois(cleMoisDe(maintenant), decalage);
  const dispo = argentDisponible({ ...d, espace, mois });
  const alertes = d.alertes.filter((a) => !a.vue && a.budgetId.startsWith(`${espace}:`)).sort((a, b) => b.seuil - a.seuil);
  const ops = d.transactions.filter((t) => t.espace === espace && t.date.startsWith(mois));

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">Finances</h1>
          <p className="text-sm text-muted">Perso et ClairetNet&apos;Eco43 restent séparés. Rien n&apos;est payé ni viré automatiquement.</p>
        </div>
        <Bouton variante="primaire" onClick={() => setOuvert({ quoi: "operation" })}>
          <Plus className="size-4" /> Opération
        </Bouton>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Choix label="Espace" valeur={espace} onChange={setEspace} options={[{ v: "perso", label: "Perso" }, { v: "pro", label: "Pro (entreprise)" }]} />
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Mois précédent" onClick={() => setDecalage(decalage - 1)} className="flex size-11 items-center justify-center rounded-xl text-muted hover:bg-card-hover hover:text-fg">
            <ChevronLeft className="size-5" />
          </button>
          <span className="min-w-36 text-center text-sm font-medium" data-testid="mois">{libelleMois(mois)}</span>
          <button type="button" aria-label="Mois suivant" onClick={() => setDecalage(decalage + 1)} className="flex size-11 items-center justify-center rounded-xl text-muted hover:bg-card-hover hover:text-fg">
            <ChevronRight className="size-5" />
          </button>
        </div>
      </div>

      {alertes.map((a) => {
        const b = d.budgets.find((x) => x.id === a.budgetId);
        if (!b) return null;
        return (
          <div key={a.id} role="alert" className={cx("flex items-center gap-3 rounded-2xl border p-3 pl-4", a.seuil === 100 ? "border-danger/40 bg-danger/10" : "border-warning/40 bg-warning/10")}>
            <AlertTriangle className={cx("size-5 shrink-0", a.seuil === 100 ? "text-danger" : "text-warning")} />
            <p className="flex-1 text-sm">
              Budget {LIBELLE_CATEGORIE[b.categorie]} : {a.seuil === 100 ? "dépassé ou atteint" : `${a.seuil} % utilisés`} en {libelleMois(a.mois).toLowerCase()}.
            </p>
            <Bouton variante="fantome" onClick={() => marquerAlerteVue(getDb(), a.id)}>OK</Bouton>
          </div>
        );
      })}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 [&>*:last-child]:col-span-2 sm:[&>*:last-child]:col-span-1">
        <Chiffre titre="Revenus" valeur={euros(dispo.totaux.revenus)} ton="succes" />
        <Chiffre titre="Dépenses" valeur={euros(dispo.totaux.depenses)} />
        <Chiffre
          titre="Disponible"
          valeur={euros(dispo.disponible)}
          ton={dispo.disponible < 0 ? "danger" : "info"}
          aide={`Après ${euros(dispo.chargesRestantes, true)} de charges à venir${espace === "perso" ? ` et ${euros(dispo.epargneMois, true)} d'épargne prévue` : ""}.`}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
        <Budgets d={d} espace={espace} mois={mois} now={maintenant} onAjouter={() => setOuvert({ quoi: "budget" })} />
        <Charges d={d} espace={espace} mois={mois} onAjouter={(c) => setOuvert({ quoi: "charge", charge: c })} />
      </div>

      {espace === "perso" && <Epargnes d={d} now={maintenant} onOuvrir={setOuvert} />}

      <Card titre={`Opérations · ${libelleMois(mois)}`}>
        {ops.length === 0 ? (
          <EtatVide icone={<Receipt className="size-6" />} titre="Aucune opération ce mois-ci" texte="Ajoute tes revenus et dépenses pour voir ce qu'il te reste." />
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {ops.map((t) => (
              <LigneOperation key={t.id} t={t} />
            ))}
          </ul>
        )}
      </Card>

      <Panneau ouvert={ouvert?.quoi === "operation"} onFermer={fermer} titre="Nouvelle opération">
        {ouvert?.quoi === "operation" && <FormOperation espace={espace} historique={d.transactions} now={maintenant} onTermine={fermer} />}
      </Panneau>
      <Panneau ouvert={ouvert?.quoi === "budget"} onFermer={fermer} titre="Budget mensuel">
        {ouvert?.quoi === "budget" && <FormBudget espace={espace} onTermine={fermer} />}
      </Panneau>
      <Panneau ouvert={ouvert?.quoi === "charge"} onFermer={fermer} titre={ouvert?.quoi === "charge" && ouvert.charge ? "Modifier la charge" : "Nouvelle charge fixe"}>
        {ouvert?.quoi === "charge" && <FormCharge espace={espace} charge={ouvert.charge} onTermine={fermer} />}
      </Panneau>
      <Panneau ouvert={ouvert?.quoi === "epargne"} onFermer={fermer} titre={ouvert?.quoi === "epargne" && ouvert.epargne ? "Modifier l'objectif" : "Objectif d'épargne"}>
        {ouvert?.quoi === "epargne" && <FormEpargne epargne={ouvert.epargne} onTermine={fermer} />}
      </Panneau>
      <Panneau ouvert={ouvert?.quoi === "versement"} onFermer={fermer} titre="Versements">
        {ouvert?.quoi === "versement" && <FormVersement epargne={ouvert.epargne} d={d} now={maintenant} onTermine={fermer} />}
      </Panneau>
    </div>
  );
}

function Chiffre({ titre, valeur, ton, aide }: { titre: string; valeur: string; ton?: "succes" | "danger" | "info"; aide?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-card p-4">
      <p className="text-xs font-medium tracking-wide text-muted uppercase">{titre}</p>
      <p className={cx("mt-1 text-2xl font-semibold tabular-nums", ton === "succes" && "text-success", ton === "danger" && "text-danger", ton === "info" && "text-primary-light")} data-testid={`chiffre-${titre}`}>
        {valeur}
      </p>
      {aide && <p className="mt-1 text-xs text-muted">{aide}</p>}
    </div>
  );
}

function Budgets({ d, espace, mois, now, onAjouter }: { d: Donnees; espace: EspaceFinance; mois: string; now: Date; onAjouter: () => void }) {
  const budgets = d.budgets.filter((b) => b.espace === espace);
  return (
    <Card titre="Budgets du mois" action={<Bouton variante="fantome" onClick={onAjouter}><Plus className="size-4" /> Budget</Bouton>}>
      {budgets.length === 0 ? (
        <p className="text-sm text-muted">Fixe un plafond par catégorie (ex. essence 150 €). Tu seras prévenu à 70 %, 90 % et 100 %.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {budgets.map((b) => {
            const e = etatBudget(b, d.transactions, mois, now);
            return (
              <li key={b.id} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-medium">{LIBELLE_CATEGORIE[b.categorie]}</span>
                  <span className="flex items-center gap-2 tabular-nums">
                    {euros(e.depense, true)} / {euros(b.plafond, true)}
                    <button type="button" aria-label={`Supprimer le budget ${LIBELLE_CATEGORIE[b.categorie]}`} onClick={() => supprimerBudget(getDb(), b.id)} className="flex size-9 items-center justify-center rounded-lg text-subtle hover:text-danger">
                      <Trash2 className="size-4" />
                    </button>
                  </span>
                </div>
                <BarreProgression
                  valeur={Math.min(1, e.part)}
                  label={`Budget ${LIBELLE_CATEGORIE[b.categorie]}`}
                  ton={e.seuil === 100 ? "danger" : e.seuil >= 70 ? "attention" : undefined}
                />
                <p className="text-xs text-muted">
                  {e.restant >= 0 ? `Reste ${euros(e.restant)}` : `Dépassé de ${euros(-e.restant)}`} · prévision fin de mois {euros(e.prevision, true)}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function Charges({ d, espace, mois, onAjouter }: { d: Donnees; espace: EspaceFinance; mois: string; onAjouter: (c?: ChargeFixe) => void }) {
  const liste = chargesDuMois(d.charges, d.transactions, espace, mois);
  const total = liste.reduce((s, c) => s + c.charge.montant, 0);
  return (
    <Card titre={`Charges fixes · ${euros(total, true)}/mois`} action={<Bouton variante="fantome" onClick={() => onAjouter()}><Plus className="size-4" /> Charge</Bouton>}>
      {liste.length === 0 ? (
        <p className="text-sm text-muted">Loyer, crédit auto, assurances, téléphone… Ajoute-les une fois, puis coche-les chaque mois quand elles sont payées.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {liste.map(({ charge: c, payee }) => (
            <li key={c.id} className="flex items-center gap-2 rounded-xl bg-surface p-2 pl-3">
              <button type="button" onClick={() => onAjouter(c)} className="flex min-h-11 flex-1 flex-col items-start justify-center text-left">
                <span className="text-sm font-medium">{c.libelle}</span>
                <span className="text-xs text-muted">Le {c.jourDuMois} · {LIBELLE_CATEGORIE[c.categorie]}</span>
              </button>
              <span className="text-sm tabular-nums">{euros(c.montant)}</span>
              <Bouton
                variante={payee ? "fantome" : "secondaire"}
                className={cx("min-h-10 px-3", payee && "text-success")}
                aria-pressed={payee}
                onClick={() => (payee ? annulerPaiementCharge(getDb(), c.id, mois) : payerCharge(getDb(), c.id, mois))}
              >
                {payee ? <><Check className="size-4" /> Payée</> : "À payer"}
              </Bouton>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

const LIBELLE_STATUT_EPARGNE = {
  atteint: "Objectif atteint",
  en_retard: "En retard",
  dans_les_temps: "Dans les temps",
  effort: "Effort à augmenter",
  sans_date: "Sans date limite",
  sans_rythme: "Pas de rythme prévu",
} as const;

function Epargnes({ d, now, onOuvrir }: { d: Donnees; now: Date; onOuvrir: (o: Ouvert) => void }) {
  const liste = d.epargnes.filter((e) => e.statut !== "archive");
  return (
    <Card titre="Objectifs d'épargne" action={<Bouton variante="fantome" onClick={() => onOuvrir({ quoi: "epargne" })}><Plus className="size-4" /> Objectif</Bouton>}>
      {liste.length === 0 ? (
        <EtatVide icone={<PiggyBank className="size-6" />} titre="Aucun objectif d'épargne" texte="Exemple : voyage à New York, 2 500 €, 200 € par mois. Je calcule le reste et la date." />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {liste.map((e) => {
            const c = calculEpargne(e, d.versements, now);
            return (
              <li key={e.id} className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-3" data-testid="epargne">
                <div className="flex items-start justify-between gap-2">
                  <button type="button" className="min-h-11 text-left" onClick={() => onOuvrir({ quoi: "epargne", epargne: e })}>
                    <span className="block font-medium">{e.nom}</span>
                    <span className="text-xs text-muted">{euros(c.epargne, true)} sur {euros(e.budgetTotal, true)}</span>
                  </button>
                  <Pastille ton={c.statut === "atteint" || c.statut === "dans_les_temps" ? "succes" : c.statut === "en_retard" ? "danger" : c.statut === "effort" ? "attention" : "neutre"}>
                    {LIBELLE_STATUT_EPARGNE[c.statut]}
                  </Pastille>
                </div>
                <BarreProgression valeur={c.pct / 100} label={`Épargne ${e.nom}`} />
                <p className="text-sm" data-testid="epargne-resume">
                  Reste <strong>{euros(c.restant)}</strong>
                  {c.moisNecessaires !== null && c.restant > 0 && <> · {c.moisNecessaires} mois à {euros(e.epargneMensuellePrevue, true)}/mois</>}
                </p>
                {c.datePrevue && c.restant > 0 && <p className="text-xs text-muted">Date prévue : {c.datePrevue.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}</p>}
                {c.statut === "effort" && <p className="text-xs text-warning">Pour tenir la date : {euros(c.mensuelNecessaire ?? 0, true)}/mois (+{euros(c.ecart, true)}).</p>}
                {c.proposition && <p className="text-xs text-muted">{c.proposition}</p>}
                <Bouton onClick={() => onOuvrir({ quoi: "versement", epargne: e })}>
                  <Plus className="size-4" /> Versement réel
                </Bouton>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function LigneOperation({ t }: { t: Transaction }) {
  return (
    <li className="flex items-center gap-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{t.libelle}</p>
        <p className="text-xs text-muted">
          {dateCourte(depuisCle(t.date))} · {LIBELLE_CATEGORIE[t.categorie]}
        </p>
      </div>
      <span className={cx("text-sm font-medium tabular-nums", t.sens === "revenu" && "text-success")}>
        {t.sens === "revenu" ? "+" : "−"}
        {euros(t.montant)}
      </span>
      <button type="button" aria-label={`Supprimer ${t.libelle}`} onClick={() => supprimerTransaction(getDb(), t.id)} className="flex size-10 items-center justify-center rounded-lg text-subtle hover:text-danger">
        <Trash2 className="size-4" />
      </button>
    </li>
  );
}

// ── Formulaires ──────────────────────────────────────────────────────────────

function SelectCategorie({ id, valeur, onChange, revenu = false }: { id: string; valeur: Categorie; onChange: (c: Categorie) => void; revenu?: boolean }) {
  return (
    <select id={id} className={classeSaisie} value={valeur} onChange={(e) => onChange(e.target.value as Categorie)}>
      {(revenu ? CATEGORIES_REVENU : CATEGORIES_DEPENSE).map((c) => (
        <option key={c} value={c}>{LIBELLE_CATEGORIE[c]}</option>
      ))}
    </select>
  );
}

function Erreur({ texte }: { texte: string | null }) {
  return texte ? <p role="alert" className="text-sm text-danger">{texte}</p> : null;
}

function FormOperation({ espace, historique, now, onTermine }: { espace: EspaceFinance; historique: Transaction[]; now: Date; onTermine: () => void }) {
  const [sens, setSens] = useState<"depense" | "revenu">("depense");
  const [montant, setMontant] = useState("");
  const [libelle, setLibelle] = useState("");
  const [categorie, setCategorie] = useState<Categorie | null>(null);
  const [date, setDate] = useState(cleJour(now));
  const [erreur, setErreur] = useState<string | null>(null);
  const [doublon, setDoublon] = useState<Transaction | null>(null);
  const toast = useToast();

  const m = parseMontant(montant);
  const suggestion = sens === "depense" && libelle.trim() ? suggererCategorie(libelle, m, historique) : null;
  const cat: Categorie = categorie ?? (sens === "revenu" ? (espace === "pro" ? "revenus_pro" : "salaire") : suggestion?.categorie ?? "autres");

  const valider = async (forcer = false) => {
    setErreur(null);
    if (m === null || m <= 0) return setErreur("Indique un montant valide, par exemple 12,50.");
    if (!libelle.trim()) return setErreur("Indique un libellé (ex. « Station Total »).");
    if (date > cleJour(now)) return setErreur("La date ne peut pas être dans le futur.");
    try {
      const r = await ajouterTransaction(getDb(), { espace, sens, montant: m, date, categorie: cat, libelle }, { forcer });
      if (!r.ok) return setDoublon(r.doublon);
      toast(r.alertes.length ? `Enregistré · alerte budget ${r.alertes.at(-1)!.seuil} %` : "Opération enregistrée");
      onTermine();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Impossible d'enregistrer.");
    }
  };

  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); void valider(); }}>
      <Choix label="Type d'opération" valeur={sens} onChange={(v) => { setSens(v); setCategorie(null); }} options={[{ v: "depense", label: "Dépense" }, { v: "revenu", label: "Revenu" }]} />
      <Champ label="Montant">{(id) => <SaisieMontant id={id} valeur={montant} onChange={setMontant} />}</Champ>
      <Champ label="Libellé" aide="Commerçant ou description.">{(id) => <input id={id} className={classeSaisie} value={libelle} onChange={(e) => setLibelle(e.target.value)} maxLength={120} />}</Champ>
      <Champ label="Catégorie">{(id) => <SelectCategorie id={id} valeur={cat} onChange={setCategorie} revenu={sens === "revenu"} />}</Champ>
      {suggestion && categorie === null && suggestion.confiance !== "elevee" && libelle.trim().length > 2 && (
        <p className="text-xs text-warning">Catégorie proposée : {LIBELLE_CATEGORIE[suggestion.categorie]} (à confirmer, je ne suis pas sûr).</p>
      )}
      <Champ label="Date">{(id) => <input id={id} type="date" className={classeSaisie} value={date} max={cleJour(now)} onChange={(e) => setDate(e.target.value)} />}</Champ>
      <p className="text-xs text-muted">Espace : {espace === "perso" ? "Perso" : "Pro (ClairetNet'Eco43)"}</p>
      <Erreur texte={erreur} />
      {doublon ? (
        <div className="flex flex-col gap-2 rounded-xl border border-warning/40 bg-warning/10 p-3">
          <p className="text-sm">Une opération identique existe déjà : {doublon.libelle}, {euros(doublon.montant)} le {dateCourte(depuisCle(doublon.date))}. C&apos;est un doublon ?</p>
          <div className="flex gap-2">
            <Bouton onClick={onTermine}>Oui, ne rien ajouter</Bouton>
            <Bouton variante="primaire" onClick={() => valider(true)}>Non, enregistrer</Bouton>
          </div>
        </div>
      ) : (
        <Bouton variante="primaire" type="submit">Enregistrer</Bouton>
      )}
    </form>
  );
}

function FormBudget({ espace, onTermine }: { espace: EspaceFinance; onTermine: () => void }) {
  const [categorie, setCategorie] = useState<Categorie>("essence");
  const [montant, setMontant] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const m = parseMontant(montant);
        if (!m) return setErreur("Indique un plafond valide.");
        await definirBudget(getDb(), espace, categorie, m);
        onTermine();
      }}
    >
      <Champ label="Catégorie">{(id) => <SelectCategorie id={id} valeur={categorie} onChange={setCategorie} />}</Champ>
      <Champ label="Plafond par mois" aide="Si un budget existe déjà pour cette catégorie, il est remplacé.">{(id) => <SaisieMontant id={id} valeur={montant} onChange={setMontant} />}</Champ>
      <Erreur texte={erreur} />
      <Bouton variante="primaire" type="submit">Enregistrer</Bouton>
    </form>
  );
}

function FormCharge({ espace, charge, onTermine }: { espace: EspaceFinance; charge?: ChargeFixe; onTermine: () => void }) {
  const [libelle, setLibelle] = useState(charge?.libelle ?? "");
  const [montant, setMontant] = useState(versSaisie(charge?.montant ?? null));
  const [categorie, setCategorie] = useState<Categorie>(charge?.categorie ?? "logement");
  const [jour, setJour] = useState(String(charge?.jourDuMois ?? 5));
  const [erreur, setErreur] = useState<string | null>(null);
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const m = parseMontant(montant);
        if (!m) return setErreur("Indique un montant valide.");
        try {
          await enregistrerCharge(getDb(), { espace: charge?.espace ?? espace, libelle, montant: m, categorie, jourDuMois: Number(jour) }, charge?.id ?? null);
          onTermine();
        } catch {
          setErreur("Vérifie le libellé et le jour (1 à 31).");
        }
      }}
    >
      <Champ label="Libellé">{(id) => <input id={id} className={classeSaisie} value={libelle} onChange={(e) => setLibelle(e.target.value)} placeholder="Loyer, crédit auto…" />}</Champ>
      <Champ label="Montant mensuel">{(id) => <SaisieMontant id={id} valeur={montant} onChange={setMontant} />}</Champ>
      <Champ label="Catégorie">{(id) => <SelectCategorie id={id} valeur={categorie} onChange={setCategorie} />}</Champ>
      <Champ label="Jour du prélèvement">{(id) => <input id={id} type="number" min={1} max={31} className={classeSaisie} value={jour} onChange={(e) => setJour(e.target.value)} />}</Champ>
      <Erreur texte={erreur} />
      <Bouton variante="primaire" type="submit">Enregistrer</Bouton>
      {charge && (
        <Bouton variante="danger" onClick={async () => { await supprimerCharge(getDb(), charge.id); onTermine(); }}>
          <Trash2 className="size-4" /> Supprimer la charge
        </Bouton>
      )}
    </form>
  );
}

function FormEpargne({ epargne, onTermine }: { epargne?: Epargne; onTermine: () => void }) {
  const [nom, setNom] = useState(epargne?.nom ?? "");
  const [total, setTotal] = useState(versSaisie(epargne?.budgetTotal ?? null));
  const [initial, setInitial] = useState(versSaisie(epargne?.montantInitial ?? null));
  const [mensuel, setMensuel] = useState(versSaisie(epargne?.epargneMensuellePrevue ?? null));
  const [limite, setLimite] = useState(epargne?.dateLimite ?? "");
  const [erreur, setErreur] = useState<string | null>(null);
  const toast = useToast();
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const t = parseMontant(total);
        const i = initial.trim() ? parseMontant(initial) : 0;
        const m = mensuel.trim() ? parseMontant(mensuel) : 0;
        if (!nom.trim()) return setErreur("Donne un nom à ton objectif.");
        if (!t) return setErreur("Indique le montant visé.");
        if (i === null || m === null) return setErreur("Vérifie les montants (ex. 400 ou 12,50).");
        const r = await enregistrerEpargne(getDb(), { nom, budgetTotal: t, montantInitial: i, epargneMensuellePrevue: m, dateLimite: limite || null }, epargne?.id ?? null);
        if (r.xp > 0) toast(texteXp(r.xp, "Épargne"));
        onTermine();
      }}
    >
      <Champ label="Nom">{(id) => <input id={id} className={classeSaisie} value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Voyage à New York" />}</Champ>
      <Champ label="Montant visé">{(id) => <SaisieMontant id={id} valeur={total} onChange={setTotal} />}</Champ>
      <Champ label="Déjà économisé" aide="Ce que tu as déjà de côté pour ce projet.">{(id) => <SaisieMontant id={id} valeur={initial} onChange={setInitial} />}</Champ>
      <Champ label="Épargne prévue par mois" aide="C'est un plan : seuls les versements que tu enregistres comptent comme épargnés.">{(id) => <SaisieMontant id={id} valeur={mensuel} onChange={setMensuel} />}</Champ>
      <Champ label="Date limite (facultatif)">{(id) => <input id={id} type="date" className={classeSaisie} value={limite} onChange={(e) => setLimite(e.target.value)} />}</Champ>
      <Erreur texte={erreur} />
      <Bouton variante="primaire" type="submit">Enregistrer</Bouton>
      {epargne && (
        <Bouton variante="danger" onClick={async () => { await supprimerEpargne(getDb(), epargne.id); onTermine(); }}>
          <Trash2 className="size-4" /> Supprimer l&apos;objectif et ses versements
        </Bouton>
      )}
    </form>
  );
}

function FormVersement({ epargne, d, now, onTermine }: { epargne: Epargne; d: Donnees; now: Date; onTermine: () => void }) {
  const [montant, setMontant] = useState(versSaisie(epargne.epargneMensuellePrevue || null));
  const [retrait, setRetrait] = useState(false);
  const [date, setDate] = useState(cleJour(now));
  const [erreur, setErreur] = useState<string | null>(null);
  const toast = useToast();
  const liste = d.versements.filter((v) => v.epargneId === epargne.id);
  return (
    <div className="flex flex-col gap-5">
      <form
        className="flex flex-col gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const m = parseMontant(montant);
          if (!m) return setErreur("Indique un montant valide.");
          try {
            const r = await enregistrerVersement(getDb(), { epargneId: epargne.id, date, montant: retrait ? -m : m });
            toast(r.xp > 0 ? texteXp(r.xp, "Versement enregistré") : "Versement enregistré");
            onTermine();
          } catch (err) {
            setErreur(err instanceof Error ? err.message : "Impossible d'enregistrer.");
          }
        }}
      >
        <p className="text-sm text-muted">{epargne.nom} : enregistre ce que tu as VRAIMENT mis de côté.</p>
        <Choix label="Sens" valeur={retrait ? "retrait" : "versement"} onChange={(v) => setRetrait(v === "retrait")} options={[{ v: "versement", label: "Versement" }, { v: "retrait", label: "Retrait" }]} />
        <Champ label="Montant">{(id) => <SaisieMontant id={id} valeur={montant} onChange={setMontant} />}</Champ>
        <Champ label="Date">{(id) => <input id={id} type="date" className={classeSaisie} value={date} max={cleJour(now)} onChange={(e) => setDate(e.target.value)} />}</Champ>
        <Erreur texte={erreur} />
        <Bouton variante="primaire" type="submit">Enregistrer</Bouton>
      </form>
      {liste.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-semibold text-muted">Historique</h3>
          <ul className="flex flex-col divide-y divide-line">
            {liste.map((v) => (
              <li key={v.id} className="flex items-center gap-3 py-1.5 text-sm">
                <span className="flex-1">{dateCourte(depuisCle(v.date))}</span>
                <span className={cx("tabular-nums", v.montant < 0 && "text-danger")}>{euros(v.montant)}</span>
                <button type="button" aria-label="Supprimer ce versement" onClick={() => supprimerVersement(getDb(), v.id)} className="flex size-10 items-center justify-center rounded-lg text-subtle hover:text-danger">
                  <Trash2 className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
