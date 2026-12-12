"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Heart, HardDrive, Plus, Smartphone, Trash2, Upload } from "lucide-react";
import { useAnneeCible } from "@/components/app-provider";
import { Bouton, Card, Chargement, Champ, Pastille, classeSaisie } from "@/components/ui";
import { ajouterCitation, basculerFavori, supprimerCitation } from "@/lib/actions";
import { type Sauvegarde, exporterDonnees, importerDonnees, lireSauvegarde, nomFichierSauvegarde } from "@/lib/backup";
import { dateCourte } from "@/lib/dates";
import { REGLAGES, ecrireReglage, getDb } from "@/lib/db";
import { useCitationsPerso, useFavoris, useReglage } from "@/lib/hooks";
import { CITATIONS_INTEGREES, LIBELLE_CATEGORIE, citationsDepuisPerso } from "@/lib/quotes";
import { CATEGORIES_CITATION, type CategorieCitation } from "@/lib/schemas";
import { compteurAnnee } from "@/lib/year";
import { avecBase } from "@/lib/base-path";
import { reinitialiserCoach } from "@/lib/actions-coach";
import { enregistrerBareme } from "@/lib/actions-sport";
import { BAREME_DEFAUT, type Bareme, fusionnerBareme } from "@/lib/xp";
import { TYPES_XP } from "@/lib/schemas";

export default function Parametres() {
  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">Paramètres</h1>
        <p className="text-sm text-muted">Tes données restent sur cet appareil. Pense à exporter une sauvegarde régulièrement.</p>
      </header>
      <div className="grid gap-5 lg:grid-cols-2">
        <SectionSauvegarde />
        <div className="flex flex-col gap-5">
          <SectionAnnee />
          <SectionStockage />
          <SectionInstallation />
          <SectionNotifications />
          <SectionCoach />
        </div>
      </div>
      <SectionCitations />
      <SectionBareme />
    </div>
  );
}

function SectionSauvegarde() {
  const dernier = useReglage<string>(REGLAGES.dernierExport);
  const fichier = useRef<HTMLInputElement>(null);
  const [lu, setLu] = useState<{ sauvegarde: Sauvegarde; resume: Record<string, number>; nom: string } | null>(null);
  const [message, setMessage] = useState<{ ton: "succes" | "danger"; texte: string } | null>(null);

  const exporter = async () => {
    const db = getDb();
    const s = await exporterDonnees(db);
    const blob = new Blob([JSON.stringify(s, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = nomFichierSauvegarde();
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    await ecrireReglage(db, REGLAGES.dernierExport, new Date().toISOString());
    setMessage({ ton: "succes", texte: "Sauvegarde exportée. Garde ce fichier en lieu sûr (cloud, clé USB…)." });
  };

  const choisir = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setMessage(null);
    setLu(null);
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    const r = lireSauvegarde(await f.text());
    if (!r.ok) setMessage({ ton: "danger", texte: r.erreur });
    else setLu({ sauvegarde: r.sauvegarde, resume: r.resume, nom: f.name });
  };

  const restaurer = async () => {
    if (!lu) return;
    try {
      await importerDonnees(getDb(), lu.sauvegarde);
      setLu(null);
      setMessage({ ton: "succes", texte: "Données restaurées." });
    } catch {
      setMessage({ ton: "danger", texte: "La restauration a échoué. Tes données actuelles n'ont pas été modifiées." });
    }
  };

  return (
    <Card titre="Sauvegarde">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted">
          Dernière sauvegarde :{" "}
          <span className="text-fg">{dernier?.valeur ? dateCourte(new Date(dernier.valeur)) : "jamais"}</span>
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          <Bouton variante="primaire" onClick={exporter}>
            <Download className="size-4" /> Exporter mes données
          </Bouton>
          <Bouton onClick={() => fichier.current?.click()}>
            <Upload className="size-4" /> Importer une sauvegarde
          </Bouton>
          <input ref={fichier} type="file" accept="application/json,.json" className="hidden" onChange={choisir} data-testid="import-fichier" />
        </div>
        {lu && (
          <div className="flex flex-col gap-3 rounded-xl border border-warning/40 bg-warning/10 p-4">
            <p className="text-sm">
              <span className="font-medium">{lu.nom}</span> — exporté le {dateCourte(new Date(lu.sauvegarde.exporteLe))}
            </p>
            <p className="text-sm text-muted">
              Contient : {Object.entries(lu.resume).map(([k, n]) => `${n} ${k}`).join(", ")}.
            </p>
            <p className="text-sm text-warning">L&apos;import remplace toutes les données actuelles de cet appareil.</p>
            <div className="grid grid-cols-2 gap-2">
              <Bouton onClick={() => setLu(null)}>Annuler</Bouton>
              <Bouton variante="primaire" onClick={restaurer}>Remplacer mes données</Bouton>
            </div>
          </div>
        )}
        {message && (
          <p role="status" className={message.ton === "succes" ? "text-sm text-success" : "text-sm text-danger"}>
            {message.texte}
          </p>
        )}
      </div>
    </Card>
  );
}

function SectionAnnee() {
  const annee = useAnneeCible();
  return <FormAnnee key={annee} annee={annee} />;
}

function FormAnnee({ annee }: { annee: number }) {
  const [v, setV] = useState<string>(String(annee));
  const c = compteurAnnee(new Date(), annee);
  const valide = /^\d{4}$/.test(v) && Number(v) >= 2026 && Number(v) <= 2100;
  return (
    <Card titre="Année cible">
      <form
        className="flex flex-col gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (valide) await ecrireReglage(getDb(), REGLAGES.anneeCible, Number(v));
        }}
      >
        <p className="text-sm text-muted">
          Le compteur de « Mon Jour » suit cette année.{" "}
          {c.phase === "apres" && "Ton année est terminée : choisis la suivante pour repartir."}
        </p>
        <div className="flex gap-2">
          <input className={classeSaisie} inputMode="numeric" value={v} onChange={(e) => setV(e.target.value)} aria-label="Année cible" maxLength={4} />
          <Bouton type="submit" disabled={!valide || Number(v) === annee}>Enregistrer</Bouton>
        </div>
      </form>
    </Card>
  );
}

function SectionStockage() {
  const [persistant, setPersistant] = useState<boolean | null>(null);
  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersistant).catch(() => setPersistant(null));
  }, []);
  const demander = async () => {
    const ok = await navigator.storage?.persist?.();
    setPersistant(!!ok);
  };
  return (
    <Card titre="Stockage sur cet appareil">
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2 text-sm">
          <HardDrive className="size-4 text-muted" />
          {persistant === null ? "Vérification…" : persistant ? <Pastille ton="succes">Protégé</Pastille> : <Pastille ton="attention">Non protégé</Pastille>}
        </div>
        <p className="text-sm text-muted">
          {persistant
            ? "Le navigateur ne supprimera pas tes données pour libérer de la place."
            : "Le navigateur pourrait effacer les données s'il manque de place. Installe l'app sur l'écran d'accueil et garde des sauvegardes."}
        </p>
        {persistant === false && <Bouton onClick={demander}>Demander la protection</Bouton>}
      </div>
    </Card>
  );
}

function SectionInstallation() {
  return (
    <Card titre="Installer l'app">
      <div className="flex gap-3 text-sm text-muted">
        <Smartphone className="mt-0.5 size-4 shrink-0" />
        <div className="flex flex-col gap-2">
          <p>
            <span className="text-fg">iPhone :</span> ouvre l&apos;app dans Safari, touche Partager puis « Sur l&apos;écran d&apos;accueil ».
          </p>
          <p>
            <span className="text-fg">PC / Mac :</span> dans Chrome ou Edge, clique sur l&apos;icône d&apos;installation dans la barre d&apos;adresse.
          </p>
          <p className="text-xs text-subtle">Adresse de l&apos;app : j75pzz6vz5-cyber.github.io/level-up-2027</p>
        </div>
      </div>
    </Card>
  );
}

function SectionNotifications() {
  const [etat, setEtat] = useState<string | null>(null);
  const tester = async () => {
    if (!("Notification" in window)) return setEtat("Ce navigateur ne gère pas les notifications. Sur iPhone, installe d'abord l'app sur l'écran d'accueil (iOS 16.4 ou plus).");
    const p = await Notification.requestPermission();
    if (p !== "granted") return setEtat("Notifications refusées. Tu peux les autoriser dans les réglages du téléphone.");
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification("Level Up 2027", { body: "Les notifications fonctionnent sur cet appareil.", icon: avecBase("/icons/icon-192.png") });
    else new Notification("Level Up 2027", { body: "Les notifications fonctionnent sur cet appareil." });
    setEtat("Notification de test envoyée.");
  };
  return (
    <Card titre="Notifications">
      <div className="flex flex-col gap-2 text-sm text-muted">
        <p>
          Pour l&apos;instant, les rappels (budget, séance, relations…) s&apos;affichent <span className="text-fg">dans l&apos;app</span>, quand tu l&apos;ouvres.
        </p>
        <p>
          Des notifications quand l&apos;app est fermée demanderaient un petit serveur d&apos;envoi : ce sera possible avec la synchro (phase 6), toujours gratuitement.
          Sur iPhone, il faudra que l&apos;app soit installée sur l&apos;écran d&apos;accueil.
        </p>
        <div>
          <Bouton onClick={tester}>Tester sur cet appareil</Bouton>
        </div>
        {etat && <p role="status" className="text-fg">{etat}</p>}
      </div>
    </Card>
  );
}

function SectionCoach() {
  const [fait, setFait] = useState(false);
  return (
    <Card titre="Coach">
      <p className="text-sm text-muted">Le coach se souvient de tes réponses (« pas cette semaine », « je ne souhaite plus… »).</p>
      <div className="mt-3 flex items-center gap-3">
        <Bouton onClick={async () => { await reinitialiserCoach(getDb()); setFait(true); }}>Réactiver toutes les propositions</Bouton>
        {fait && <span role="status" className="text-sm text-success">C&apos;est fait.</span>}
      </div>
    </Card>
  );
}

function SectionCitations() {
  const perso = useCitationsPerso();
  const favoris = useFavoris();
  const [texte, setTexte] = useState("");
  const [cat, setCat] = useState<CategorieCitation>("motivation");
  const [erreur, setErreur] = useState<string | null>(null);
  if (!perso || !favoris) return <Card titre="Phrases du jour"><Chargement /></Card>;

  const toutes = [...CITATIONS_INTEGREES, ...citationsDepuisPerso(perso)];
  const listeFavoris = toutes.filter((c) => favoris.has(c.id));

  const ajouter = async (e: React.FormEvent) => {
    e.preventDefault();
    setErreur(null);
    try {
      await ajouterCitation(getDb(), texte, cat);
      setTexte("");
    } catch {
      setErreur("La phrase doit faire entre 3 et 300 caractères.");
    }
  };

  return (
    <Card titre="Phrases du jour">
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <form onSubmit={ajouter} className="flex flex-col gap-3">
            <Champ label="Ajouter ma propre phrase">
              {(id) => <textarea id={id} className={`${classeSaisie} min-h-20`} value={texte} onChange={(e) => setTexte(e.target.value)} maxLength={300} placeholder="Ex. : Chaque séance compte." />}
            </Champ>
            <div className="flex gap-2">
              <select className={classeSaisie} value={cat} onChange={(e) => setCat(e.target.value as CategorieCitation)} aria-label="Thème">
                {CATEGORIES_CITATION.map((c) => (
                  <option key={c} value={c}>{LIBELLE_CATEGORIE[c]}</option>
                ))}
              </select>
              <Bouton type="submit" variante="primaire" disabled={texte.trim().length < 3}>
                <Plus className="size-4" /> Ajouter
              </Bouton>
            </div>
            {erreur && <p className="text-sm text-danger">{erreur}</p>}
          </form>
          <div>
            <p className="mb-2 text-sm font-medium">Mes phrases ({perso.length})</p>
            {perso.length === 0 ? (
              <p className="text-sm text-muted">Aucune pour l&apos;instant. Elles s&apos;ajouteront à la rotation quotidienne.</p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {perso.map((q) => (
                  <li key={q.id} className="flex items-center gap-2 rounded-xl bg-surface px-3 py-1">
                    <span className="flex-1 text-sm">{q.texte}</span>
                    <Pastille>{LIBELLE_CATEGORIE[q.categorie]}</Pastille>
                    <button type="button" onClick={() => supprimerCitation(getDb(), q.id)} aria-label="Supprimer la phrase" className="flex size-11 items-center justify-center text-subtle hover:text-danger">
                      <Trash2 className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <div>
          <p className="mb-2 text-sm font-medium">Mes favoris ({listeFavoris.length})</p>
          {listeFavoris.length === 0 ? (
            <p className="text-sm text-muted">Touche le cœur sur la phrase du jour pour la garder ici.</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {listeFavoris.map((q) => (
                <li key={q.id} className="flex items-center gap-2 rounded-xl bg-surface px-3 py-1">
                  <span className="flex-1 text-sm">{q.texte.replace(/\{\w+\}/g, "…")}</span>
                  <button type="button" onClick={() => basculerFavori(getDb(), q.id)} aria-label="Retirer des favoris" className="flex size-11 items-center justify-center">
                    <Heart className="size-4 fill-danger text-danger" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Card>
  );
}

function SectionBareme() {
  const perso = useReglage<Partial<Bareme>>(REGLAGES.bareme);
  if (!perso) return <Card titre="Barème d'XP"><Chargement /></Card>;
  return <FormBareme key={JSON.stringify(perso.valeur)} initial={fusionnerBareme(perso.valeur)} />;
}

function FormBareme({ initial }: { initial: Bareme }) {
  const [v, setV] = useState(() => Object.fromEntries(TYPES_XP.map((t) => [t, { xp: String(initial[t].xp), plafond: initial[t].plafondJour === null ? "" : String(initial[t].plafondJour) }])));
  const [ok, setOk] = useState(false);
  const enregistrer = async (e: React.FormEvent) => {
    e.preventDefault();
    const res: Record<string, { xp: number; plafondJour: number | null }> = {};
    for (const t of TYPES_XP) {
      const xp = Math.max(0, Math.round(Number(v[t].xp) || 0));
      const pl = v[t].plafond.trim() === "" ? null : Math.max(0, Math.round(Number(v[t].plafond) || 0));
      res[t] = { xp, plafondJour: pl };
    }
    await enregistrerBareme(getDb(), res);
    setOk(true);
  };
  const entree = "min-h-10 w-20 rounded-lg border border-line bg-surface px-2 text-right text-base sm:text-sm";
  return (
    <Card titre="Barème d'XP">
      <form onSubmit={enregistrer} className="flex flex-col gap-3">
        <p className="text-sm text-muted">Change les valeurs si tu veux. L&apos;XP déjà gagnée ne change pas. Plafond = nombre de gains maximum par jour (vide = sans limite).</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[320px] text-sm">
            <thead>
              <tr className="text-xs text-muted">
                <th className="py-1 text-left font-normal">Action</th>
                <th className="py-1 text-right font-normal">XP</th>
                <th className="py-1 text-right font-normal">Plafond/jour</th>
              </tr>
            </thead>
            <tbody>
              {TYPES_XP.map((t) => (
                <tr key={t} className="border-t border-line">
                  <td className="py-1.5 pr-2">{BAREME_DEFAUT[t].libelle}</td>
                  <td className="py-1.5 text-right">
                    <input aria-label={`XP : ${BAREME_DEFAUT[t].libelle}`} inputMode="numeric" className={entree} value={v[t].xp} onChange={(e) => { setOk(false); setV({ ...v, [t]: { ...v[t], xp: e.target.value } }); }} />
                  </td>
                  <td className="py-1.5 pl-2 text-right">
                    <input aria-label={`Plafond : ${BAREME_DEFAUT[t].libelle}`} inputMode="numeric" className={entree} value={v[t].plafond} onChange={(e) => { setOk(false); setV({ ...v, [t]: { ...v[t], plafond: e.target.value } }); }} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Bouton type="submit" variante="primaire">Enregistrer le barème</Bouton>
          <Bouton onClick={async () => { await enregistrerBareme(getDb(), {}); setOk(true); }}>Valeurs par défaut</Bouton>
          {ok && <span className="text-sm text-success" role="status">Barème enregistré.</span>}
        </div>
      </form>
    </Card>
  );
}
