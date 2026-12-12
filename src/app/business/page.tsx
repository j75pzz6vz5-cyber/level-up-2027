"use client";

import { useCallback, useState } from "react";
import { Copy, FileText, Lightbulb, Plus, Trash2, Users } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { BarreProgression, Bouton, Card, Chargement, Champ, Choix, EtatVide, Panneau, Pastille, SaisieMontant, classeSaisie, cx } from "@/components/ui";
import { texteXp, useToast } from "@/components/xp-toast";
import {
  type EtapeDevis, avancerDevis, enregistrerContenu, enregistrerDevis, enregistrerProspect, marquerPublie, noterProspect,
  supprimerContenu, supprimerDevis, supprimerProspect,
} from "@/lib/actions-business";
import {
  IDEES_CONTENU, LIBELLE_SOURCE, LIBELLE_STATUT, STATUTS_ACTIFS, alertesBusiness, brouillonRelance, brouillonReponse,
  chiffreAffaires, devisEnTexte, relanceParDefaut, totalDevis,
} from "@/lib/business";
import { cleJour, dateCourte, depuisCle } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { euros, parseMontant, versSaisie } from "@/lib/finances";
import { useBusiness, useFinances, useObjectifs } from "@/lib/hooks";
import { type Contenu, type Devis, type LigneDevis, type Prospect, SOURCES_PROSPECT, STATUTS_PROSPECT } from "@/lib/schemas";

type Onglet = "bord" | "prospects" | "devis" | "contenus";
type Ouvert =
  | { quoi: "prospect"; p?: Prospect }
  | { quoi: "devis"; d?: Devis; prospect?: Prospect }
  | { quoi: "contenu"; c?: Contenu; modele?: (typeof IDEES_CONTENU)[number] }
  | { quoi: "texte"; titre: string; texte: string }
  | null;

async function copier(texte: string, toast: (t: string) => void) {
  try {
    await navigator.clipboard.writeText(texte);
    toast("Copié : colle-le dans ton message");
  } catch {
    toast("Copie impossible : sélectionne le texte à la main");
  }
}

export default function Business() {
  const { maintenant } = useApp();
  const b = useBusiness();
  const fin = useFinances();
  const goals = useObjectifs();
  const [onglet, setOnglet] = useState<Onglet>("bord");
  const [ouvert, setOuvert] = useState<Ouvert>(null);
  const fermer = useCallback(() => setOuvert(null), []);
  const toast = useToast();

  if (!maintenant || !b || !fin || !goals) return <Chargement />;
  const annee = maintenant.getFullYear() < 2027 ? 2027 : maintenant.getFullYear();
  const ca = chiffreAffaires(b.devis, fin.transactions, annee);
  const objectif = goals.find((g) => g.domainId === "business" && /chiffre d.affaires/i.test(g.titre));
  const alertes = alertesBusiness({ ...b, now: maintenant });

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">Business</h1>
          <p className="text-sm text-muted">ClairetNet&apos;Eco43 : prospects, devis, CA. L&apos;app prépare tes messages, c&apos;est toi qui les envoies.</p>
        </div>
        <Bouton
          variante="primaire"
          onClick={() => setOuvert(onglet === "devis" ? { quoi: "devis" } : onglet === "contenus" ? { quoi: "contenu" } : { quoi: "prospect" })}
        >
          <Plus className="size-4" /> {onglet === "devis" ? "Devis" : onglet === "contenus" ? "Contenu" : "Prospect"}
        </Bouton>
      </header>

      <div className="-mx-1 overflow-x-auto px-1">
        <Choix
          label="Section"
          valeur={onglet}
          onChange={setOnglet}
          options={[
            { v: "bord", label: "Résumé" },
            { v: "prospects", label: `Prospects (${b.prospects.filter((p) => STATUTS_ACTIFS.includes(p.statut)).length})` },
            { v: "devis", label: "Devis" },
            { v: "contenus", label: "Contenus" },
          ]}
        />
      </div>

      {onglet === "bord" && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Chiffre titre="CA signé" valeur={euros(ca.signe, true)} />
            <Chiffre titre="CA facturé" valeur={euros(ca.facture, true)} />
            <Chiffre titre="CA encaissé" valeur={euros(ca.encaisse, true)} ton="succes" />
            <Chiffre titre="Bénéfice estimé" valeur={euros(ca.benefice, true)} aide={`Encaissé − ${euros(ca.depenses, true)} de dépenses pro`} />
          </div>
          {objectif && (
            <Card titre={`Objectif ${annee}`}>
              <p className="mb-2 text-sm">{objectif.titre}</p>
              <BarreProgression valeur={Math.min(1, ca.encaisse / 100000)} label="Objectif de chiffre d'affaires" />
              <p className="mt-2 text-xs text-muted">{euros(ca.encaisse, true)} encaissés sur 1 000 €. Seul l&apos;argent réellement reçu compte.</p>
            </Card>
          )}
          <Card titre="À faire (assistant commercial)">
            {alertes.length === 0 ? (
              <p className="text-sm text-muted">Rien d&apos;urgent. Continue comme ça.</p>
            ) : (
              <ul className="flex flex-col gap-2" data-testid="alertes-business">
                {alertes.map((a) => (
                  <li key={a.id}>
                    <button
                      type="button"
                      className="flex min-h-11 w-full items-center gap-3 rounded-xl bg-surface px-3 py-2 text-left text-sm hover:bg-card-hover"
                      onClick={() => {
                        const p = b.prospects.find((x) => x.id === a.prospectId);
                        const d = b.devis.find((x) => x.id === a.devisId);
                        if (a.id.startsWith("relancer-devis") && d) setOuvert({ quoi: "texte", titre: "Relance à envoyer", texte: brouillonRelance(d) });
                        else if (a.id.startsWith("devis:") && p) setOuvert({ quoi: "devis", prospect: p });
                        else if (p) setOuvert({ quoi: "prospect", p });
                        else setOnglet(a.lien as Onglet);
                      }}
                    >
                      <span className="size-2 shrink-0 rounded-full bg-warning" />
                      {a.texte}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <p className="text-xs text-subtle">Ce suivi ne remplace pas une comptabilité officielle ni tes déclarations (URSSAF, impôts).</p>
        </>
      )}

      {onglet === "prospects" && (
        <Card titre="Prospects et clients">
          {b.prospects.length === 0 ? (
            <EtatVide icone={<Users className="size-6" />} titre="Aucun prospect" texte="Ajoute chaque demande reçue (Facebook, TikTok, bouche-à-oreille…). Ou dis à l'assistant : « Note : nouveau client pour une terrasse »." />
          ) : (
            <ul className="flex flex-col gap-2">
              {[...b.prospects]
                .sort((x, y) => STATUTS_PROSPECT.indexOf(x.statut) - STATUTS_PROSPECT.indexOf(y.statut))
                .map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => setOuvert({ quoi: "prospect", p })} className="flex min-h-11 w-full items-center gap-3 rounded-xl bg-surface px-3 py-2 text-left hover:bg-card-hover">
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium">{p.nom}</span>
                        <span className="text-xs text-muted">{[p.prestation, p.commune, LIBELLE_SOURCE[p.source]].filter(Boolean).join(" · ")}</span>
                      </span>
                      <Pastille ton={p.statut === "devis_accepte" || p.statut === "termine" ? "succes" : p.statut === "perdu" || p.statut === "devis_refuse" ? "neutre" : "info"}>
                        {LIBELLE_STATUT[p.statut]}
                      </Pastille>
                    </button>
                  </li>
                ))}
            </ul>
          )}
        </Card>
      )}

      {onglet === "devis" && (
        <Card titre="Devis et factures">
          {b.devis.length === 0 ? (
            <EtatVide icone={<FileText className="size-6" />} titre="Aucun devis" texte="Crée un devis ligne par ligne. Le total se calcule tout seul." />
          ) : (
            <ul className="flex flex-col gap-3">
              {[...b.devis].sort((x, y) => y.numero.localeCompare(x.numero)).map((d) => (
                <LigneDevisCarte key={d.id} d={d} now={maintenant} onTexte={(titre, texte) => setOuvert({ quoi: "texte", titre, texte })} onModifier={() => setOuvert({ quoi: "devis", d })} />
              ))}
            </ul>
          )}
        </Card>
      )}

      {onglet === "contenus" && (
        <>
          <Card titre="Mes contenus">
            {b.contenus.length === 0 ? (
              <p className="text-sm text-muted">Choisis une idée ci-dessous pour préparer ta prochaine vidéo. Tu publies toi-même sur TikTok ou Facebook, puis tu la marques « publiée ».</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {b.contenus.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-surface p-2 pl-3">
                    <button type="button" className="min-h-11 flex-1 text-left" onClick={() => setOuvert({ quoi: "contenu", c })}>
                      <span className="block text-sm font-medium">{c.titre}</span>
                      <span className="text-xs text-muted">
                        {c.plateforme === "les_deux" ? "TikTok + Facebook" : c.plateforme === "tiktok" ? "TikTok" : "Facebook"}
                        {c.datePrevue && ` · prévu le ${dateCourte(depuisCle(c.datePrevue))}`}
                      </span>
                    </button>
                    {c.statut === "publie" ? (
                      <Pastille ton="succes">Publié</Pastille>
                    ) : (
                      <Bouton
                        onClick={async () => {
                          const xp = await marquerPublie(getDb(), c.id, cleJour(new Date()));
                          toast(texteXp(xp, "Publication notée"));
                        }}
                      >
                        J&apos;ai publié
                      </Bouton>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card titre="Idées de vidéos">
            <ul className="grid gap-2 md:grid-cols-2">
              {IDEES_CONTENU.map((i) => (
                <li key={i.titre} className="flex flex-col gap-1 rounded-xl border border-dashed border-line p-3">
                  <p className="flex items-center gap-2 text-sm font-medium"><Lightbulb className="size-4 text-warning" /> {i.titre}</p>
                  <p className="text-xs text-muted">Accroche : « {i.accroche} »</p>
                  <p className="text-xs text-subtle">Plans : {i.plans}</p>
                  <div><Bouton variante="fantome" className="mt-1" onClick={() => setOuvert({ quoi: "contenu", modele: i })}><Plus className="size-4" /> Préparer</Bouton></div>
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}

      <Panneau ouvert={ouvert?.quoi === "prospect"} onFermer={fermer} titre={ouvert?.quoi === "prospect" && ouvert.p ? ouvert.p.nom : "Nouveau prospect"}>
        {ouvert?.quoi === "prospect" && <FormProspect key={ouvert.p?.id ?? "n"} p={ouvert.p} now={maintenant} onTermine={fermer} onDevis={(p) => setOuvert({ quoi: "devis", prospect: p })} />}
      </Panneau>
      <Panneau ouvert={ouvert?.quoi === "devis"} onFermer={fermer} titre={ouvert?.quoi === "devis" && ouvert.d ? `Devis ${ouvert.d.numero}` : "Nouveau devis"}>
        {ouvert?.quoi === "devis" && <FormDevis d={ouvert.d} prospect={ouvert.prospect} onTermine={fermer} />}
      </Panneau>
      <Panneau ouvert={ouvert?.quoi === "contenu"} onFermer={fermer} titre={ouvert?.quoi === "contenu" && ouvert.c ? "Modifier le contenu" : "Nouveau contenu"}>
        {ouvert?.quoi === "contenu" && <FormContenu c={ouvert.c} modele={ouvert.modele} onTermine={fermer} />}
      </Panneau>
      <Panneau ouvert={ouvert?.quoi === "texte"} onFermer={fermer} titre={ouvert?.quoi === "texte" ? ouvert.titre : ""}>
        {ouvert?.quoi === "texte" && (
          <div className="flex flex-col gap-3">
            <textarea aria-label="Texte à copier" rows={12} className={classeSaisie} defaultValue={ouvert.texte} id="texte-a-copier" />
            <Bouton variante="primaire" onClick={() => copier((document.getElementById("texte-a-copier") as HTMLTextAreaElement).value, toast)}>
              <Copy className="size-4" /> Copier
            </Bouton>
            <p className="text-xs text-muted">Rien n&apos;est envoyé par l&apos;app : colle ce texte dans Messenger, SMS ou e-mail, relis-le et envoie-le toi-même.</p>
          </div>
        )}
      </Panneau>
    </div>
  );
}

function Chiffre({ titre, valeur, ton, aide }: { titre: string; valeur: string; ton?: "succes"; aide?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-card p-4">
      <p className="text-xs font-medium tracking-wide text-muted uppercase">{titre}</p>
      <p className={cx("mt-1 text-xl font-semibold tabular-nums sm:text-2xl", ton === "succes" && "text-success")} data-testid={`ca-${titre}`}>{valeur}</p>
      {aide && <p className="mt-1 text-xs text-muted">{aide}</p>}
    </div>
  );
}

const ETAPES: Record<Devis["statut"], { etape: EtapeDevis; label: string }[]> = {
  brouillon: [{ etape: "envoyer", label: "Je l'ai envoyé" }],
  envoye: [{ etape: "accepter", label: "Accepté" }, { etape: "refuser", label: "Refusé" }],
  accepte: [],
  refuse: [{ etape: "accepter", label: "Finalement accepté" }],
};

function LigneDevisCarte({ d, now, onTexte, onModifier }: { d: Devis; now: Date; onTexte: (titre: string, texte: string) => void; onModifier: () => void }) {
  const toast = useToast();
  const faire = async (etape: EtapeDevis) => {
    try {
      const r = await avancerDevis(getDb(), d.id, etape, cleJour(now));
      toast(r.xp > 0 ? texteXp(r.xp, "Devis envoyé") : "Enregistré");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Impossible");
    }
  };
  const actions = [...ETAPES[d.statut]];
  if (d.statut === "accepte" && !d.factureLe) actions.push({ etape: "facturer", label: "Facturé" });
  if (d.statut === "accepte" && !d.encaisseLe) actions.push({ etape: "encaisser", label: "Payé (encaissé)" });
  if (d.encaisseLe) actions.push({ etape: "annuler_encaissement", label: "Annuler l'encaissement" });
  const statut = d.encaisseLe ? "Encaissé" : d.factureLe ? "Facturé" : { brouillon: "Brouillon", envoye: "Envoyé", accepte: "Accepté", refuse: "Refusé" }[d.statut];
  return (
    <li className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-3" data-testid="devis">
      <div className="flex items-start justify-between gap-2">
        <button type="button" className="min-h-11 text-left" onClick={onModifier}>
          <span className="block font-medium">{d.numero} · {d.client}</span>
          <span className="text-sm tabular-nums">{euros(totalDevis(d.lignes))}</span>
        </button>
        <Pastille ton={d.encaisseLe ? "succes" : d.statut === "refuse" ? "neutre" : "info"}>{statut}</Pastille>
      </div>
      <div className="flex flex-wrap gap-2">
        {actions.map((a) => (
          <Bouton key={a.etape} variante={a.etape === "annuler_encaissement" ? "fantome" : "secondaire"} onClick={() => faire(a.etape)}>{a.label}</Bouton>
        ))}
        <Bouton variante="fantome" onClick={() => onTexte(`Devis ${d.numero}`, devisEnTexte(d, (c) => euros(c)))}><Copy className="size-4" /> Texte</Bouton>
        {d.statut === "envoye" && <Bouton variante="fantome" onClick={() => onTexte("Relance à envoyer", brouillonRelance(d))}>Relance</Bouton>}
      </div>
    </li>
  );
}

function Erreur({ t }: { t: string | null }) {
  return t ? <p role="alert" className="text-sm text-danger">{t}</p> : null;
}

function FormProspect({ p, now, onTermine, onDevis }: { p?: Prospect; now: Date; onTermine: () => void; onDevis: (p: Prospect) => void }) {
  const [nom, setNom] = useState(p?.nom ?? "");
  const [source, setSource] = useState<Prospect["source"]>(p?.source ?? "facebook");
  const [contact, setContact] = useState(p?.contact ?? "");
  const [commune, setCommune] = useState(p?.commune ?? "");
  const [prestation, setPrestation] = useState(p?.prestation ?? "");
  const [description, setDescription] = useState(p?.description ?? "");
  const [budget, setBudget] = useState(versSaisie(p?.budgetAnnonce ?? null));
  const [statut, setStatut] = useState<Prospect["statut"]>(p?.statut ?? "nouveau");
  const [relance, setRelance] = useState(p?.relance ?? "");
  const [note, setNote] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const toast = useToast();
  const brouillon = p ? brouillonReponse({ ...p, commune, prestation, description }) : null;

  return (
    <div className="flex flex-col gap-5">
      <form
        className="flex flex-col gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!nom.trim()) return setErreur("Indique un nom ou un pseudo.");
          const r = await enregistrerProspect(
            getDb(),
            { nom, source, contact, commune, prestation, description, statut, budgetAnnonce: budget.trim() ? parseMontant(budget) : null, relance: relance || null },
            p?.id ?? null,
          );
          if (r.xp > 0) toast(texteXp(r.xp, "Prospect contacté"));
          onTermine();
        }}
      >
        <Champ label="Nom ou pseudo">{(id) => <input id={id} className={classeSaisie} value={nom} onChange={(e) => setNom(e.target.value)} />}</Champ>
        <div className="grid grid-cols-2 gap-3">
          <Champ label="Source">
            {(id) => (
              <select id={id} className={classeSaisie} value={source} onChange={(e) => setSource(e.target.value as Prospect["source"])}>
                {SOURCES_PROSPECT.map((s) => <option key={s} value={s}>{LIBELLE_SOURCE[s]}</option>)}
              </select>
            )}
          </Champ>
          <Champ label="Statut">
            {(id) => (
              <select id={id} className={classeSaisie} value={statut} onChange={(e) => setStatut(e.target.value as Prospect["statut"])}>
                {STATUTS_PROSPECT.map((s) => <option key={s} value={s}>{LIBELLE_STATUT[s]}</option>)}
              </select>
            )}
          </Champ>
        </div>
        <Champ label="Prestation">{(id) => <input id={id} className={classeSaisie} value={prestation} onChange={(e) => setPrestation(e.target.value)} placeholder="Terrasse, vitres, façade…" />}</Champ>
        <div className="grid grid-cols-2 gap-3">
          <Champ label="Commune">{(id) => <input id={id} className={classeSaisie} value={commune} onChange={(e) => setCommune(e.target.value)} />}</Champ>
          <Champ label="Budget annoncé">{(id) => <SaisieMontant id={id} valeur={budget} onChange={setBudget} />}</Champ>
        </div>
        <Champ label="Contact (facultatif)">{(id) => <input id={id} className={classeSaisie} value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Téléphone, Messenger…" />}</Champ>
        <Champ label="Description">{(id) => <textarea id={id} rows={3} className={classeSaisie} value={description} onChange={(e) => setDescription(e.target.value)} />}</Champ>
        <Champ label="Prochaine relance">
          {(id) => (
            <div className="flex gap-2">
              <input id={id} type="date" className={classeSaisie} value={relance} onChange={(e) => setRelance(e.target.value)} />
              <Bouton variante="fantome" className="shrink-0 whitespace-nowrap" onClick={() => setRelance(relanceParDefaut(now))}>+3 j</Bouton>
            </div>
          )}
        </Champ>
        <Erreur t={erreur} />
        <Bouton variante="primaire" type="submit">Enregistrer</Bouton>
      </form>

      {p && brouillon && (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-muted">Réponse proposée (à relire, tu l&apos;envoies toi-même)</h3>
          <pre className="rounded-xl bg-card p-3 text-xs whitespace-pre-wrap text-fg">{brouillon}</pre>
          <div className="flex flex-wrap gap-2">
            <Bouton onClick={() => copier(brouillon, toast)}><Copy className="size-4" /> Copier la réponse</Bouton>
            <Bouton onClick={() => onDevis(p)}><FileText className="size-4" /> Créer un devis</Bouton>
          </div>
        </div>
      )}

      {p && (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-muted">Historique</h3>
          <ul className="flex flex-col gap-1 text-sm">
            {[...p.historique].reverse().map((h, i) => (
              <li key={i} className="flex gap-2"><span className="shrink-0 text-xs text-muted">{dateCourte(new Date(h.date))}</span> {h.texte}</li>
            ))}
          </ul>
          <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); await noterProspect(getDb(), p.id, note); setNote(""); onTermine(); }}>
            <input aria-label="Ajouter une note" className={classeSaisie} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Appelé, rappeler jeudi…" />
            <Bouton type="submit">Noter</Bouton>
          </form>
          <Bouton variante="danger" onClick={async () => { await supprimerProspect(getDb(), p.id); onTermine(); }}>
            <Trash2 className="size-4" /> Supprimer le prospect
          </Bouton>
        </div>
      )}
    </div>
  );
}

type LigneSaisie = { libelle: string; quantite: string; prix: string };

function FormDevis({ d, prospect, onTermine }: { d?: Devis; prospect?: Prospect; onTermine: () => void }) {
  const [client, setClient] = useState(d?.client ?? prospect?.nom ?? "");
  const [lignes, setLignes] = useState<LigneSaisie[]>(
    d?.lignes.map((l) => ({ libelle: l.libelle, quantite: String(l.quantite).replace(".", ","), prix: versSaisie(l.prixUnitaire) })) ?? [
      { libelle: prospect?.prestation ?? "", quantite: "1", prix: "" },
    ],
  );
  const [erreur, setErreur] = useState<string | null>(null);
  const verrouille = !!d && d.statut !== "brouillon";
  const lues: (LigneDevis | null)[] = lignes.map((l) => {
    const q = Number(l.quantite.replace(",", "."));
    const p = parseMontant(l.prix);
    return l.libelle.trim() && q > 0 && p !== null ? { libelle: l.libelle.trim(), quantite: q, prixUnitaire: p } : null;
  });
  const total = totalDevis(lues.filter((x): x is LigneDevis => !!x));
  const maj = (i: number, champ: keyof LigneSaisie, v: string) => setLignes(lignes.map((l, j) => (j === i ? { ...l, [champ]: v } : l)));

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (lues.some((l) => !l)) return setErreur("Chaque ligne a besoin d'un libellé, d'une quantité et d'un prix.");
        try {
          await enregistrerDevis(getDb(), verrouille ? { client } : { client, lignes: lues as LigneDevis[], prospectId: d?.prospectId ?? prospect?.id ?? null }, d?.id ?? null);
          onTermine();
        } catch (err) {
          setErreur(err instanceof Error ? err.message : "Impossible d'enregistrer.");
        }
      }}
    >
      <Champ label="Client">{(id) => <input id={id} className={classeSaisie} value={client} onChange={(e) => setClient(e.target.value)} />}</Champ>
      <fieldset className="flex flex-col gap-3" disabled={verrouille}>
        <legend className="mb-1 text-sm font-medium">Lignes</legend>
        {lignes.map((l, i) => (
          <div key={i} className="grid grid-cols-[1fr_4.5rem_6.5rem] gap-2">
            <input aria-label={`Libellé ligne ${i + 1}`} className={classeSaisie} value={l.libelle} onChange={(e) => maj(i, "libelle", e.target.value)} placeholder="Nettoyage terrasse (m²)" />
            <input aria-label={`Quantité ligne ${i + 1}`} inputMode="decimal" className={classeSaisie} value={l.quantite} onChange={(e) => maj(i, "quantite", e.target.value)} />
            <SaisieMontant id={`prix-${i}`} valeur={l.prix} onChange={(v) => maj(i, "prix", v)} placeholder="Prix" />
          </div>
        ))}
        {!verrouille && (
          <div className="flex gap-2">
            <Bouton variante="fantome" onClick={() => setLignes([...lignes, { libelle: "", quantite: "1", prix: "" }])}><Plus className="size-4" /> Ligne</Bouton>
            {lignes.length > 1 && <Bouton variante="fantome" onClick={() => setLignes(lignes.slice(0, -1))}>Retirer la dernière</Bouton>}
          </div>
        )}
      </fieldset>
      <p className="text-lg font-semibold" data-testid="total-devis">Total : {euros(total)}</p>
      {verrouille && <p className="text-xs text-muted">Ce devis a été envoyé : ses lignes ne changent plus.</p>}
      <Erreur t={erreur} />
      <Bouton variante="primaire" type="submit">Enregistrer</Bouton>
      {d && !d.encaisseLe && (
        <Bouton variante="danger" onClick={async () => { await supprimerDevis(getDb(), d.id); onTermine(); }}>
          <Trash2 className="size-4" /> Supprimer le devis
        </Bouton>
      )}
    </form>
  );
}

function FormContenu({ c, modele, onTermine }: { c?: Contenu; modele?: (typeof IDEES_CONTENU)[number]; onTermine: () => void }) {
  const [titre, setTitre] = useState(c?.titre ?? modele?.titre ?? "");
  const [plateforme, setPlateforme] = useState<Contenu["plateforme"]>(c?.plateforme ?? "tiktok");
  const [accroche, setAccroche] = useState(c?.accroche ?? modele?.accroche ?? "");
  const [texte, setTexte] = useState(c?.texte ?? (modele ? `Plans à filmer : ${modele.plans}\n\nDescription :\n\n#nettoyage #avantapres #hauteloire` : ""));
  const [date, setDate] = useState(c?.datePrevue ?? "");
  const [erreur, setErreur] = useState<string | null>(null);
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!titre.trim()) return setErreur("Donne un titre.");
        await enregistrerContenu(getDb(), { titre, plateforme, accroche, texte, datePrevue: date || null, statut: c?.statut === "publie" ? "publie" : "pret" }, c?.id ?? null);
        onTermine();
      }}
    >
      <Champ label="Titre">{(id) => <input id={id} className={classeSaisie} value={titre} onChange={(e) => setTitre(e.target.value)} />}</Champ>
      <Choix label="Plateforme" valeur={plateforme} onChange={setPlateforme} options={[{ v: "tiktok", label: "TikTok" }, { v: "facebook", label: "Facebook" }, { v: "les_deux", label: "Les deux" }]} />
      <Champ label="Accroche (3 premières secondes)">{(id) => <input id={id} className={classeSaisie} value={accroche} onChange={(e) => setAccroche(e.target.value)} />}</Champ>
      <Champ label="Script, plans, description">{(id) => <textarea id={id} rows={6} className={classeSaisie} value={texte} onChange={(e) => setTexte(e.target.value)} />}</Champ>
      <Champ label="Date prévue">{(id) => <input id={id} type="date" className={classeSaisie} value={date} onChange={(e) => setDate(e.target.value)} />}</Champ>
      <Erreur t={erreur} />
      <Bouton variante="primaire" type="submit">Enregistrer</Bouton>
      {c && (
        <Bouton variante="danger" onClick={async () => { await supprimerContenu(getDb(), c.id); onTermine(); }}>
          <Trash2 className="size-4" /> Supprimer
        </Bouton>
      )}
    </form>
  );
}
