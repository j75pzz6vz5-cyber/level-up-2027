"use client";

import { useEffect, useRef, useState } from "react";
import { Bot, Check, Mic, MicOff, Send, Trash2, X } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { Bouton, Card, Chargement, classeSaisie, cx } from "@/components/ui";
import { useToast } from "@/components/xp-toast";
import { EXEMPLES, type Intention, comprendre, decrire } from "@/lib/assistant";
import { effacerHistorique, executer, journaliser, repondre } from "@/lib/assistant-actions";
import { getDb } from "@/lib/db";
import { useCommandes, useFinances, useHabitudes } from "@/lib/hooks";

type EnAttente = { texte: string; intention: Intention; description: string };

/** Reconnaissance vocale du navigateur (si disponible). */
type Reco = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};
function creerReco(): Reco | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Reco; webkitSpeechRecognition?: new () => Reco };
  const C = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return C ? new C() : null;
}

export default function Assistant() {
  const { maintenant } = useApp();
  const habits = useHabitudes();
  const fin = useFinances();
  const commandes = useCommandes();
  const [texte, setTexte] = useState("");
  const [attente, setAttente] = useState<EnAttente | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [ecoute, setEcoute] = useState(false);
  const [vocal, setVocal] = useState<boolean | null>(null);
  const reco = useRef<Reco | null>(null);
  const toast = useToast();

  useEffect(() => {
    // Détecté côté navigateur seulement (après le premier affichage).
    const r = creerReco();
    reco.current = r;
    const id = setTimeout(() => setVocal(!!r), 0);
    return () => clearTimeout(id);
  }, []);

  if (!maintenant || !habits || !fin || !commandes) return <Chargement />;

  const envoyer = async (phrase: string) => {
    const t = phrase.trim();
    if (!t || occupe) return;
    setTexte("");
    setAttente(null);
    const db = getDb();
    const i = comprendre(t, { now: new Date(), habits, epargnes: fin.epargnes, historique: fin.transactions });
    if (i.type === "question") {
      await journaliser(db, t, await repondre(db, i.sujet, i.categorie), "reponse");
    } else if (i.type === "incomplet") {
      await journaliser(db, t, i.message, "incompris");
    } else if (i.type === "inconnu") {
      await journaliser(db, t, "Je n'ai pas compris. Essaie une phrase comme les exemples ci-dessous, ou fais-le depuis la page concernée.", "incompris");
    } else {
      setAttente({ texte: t, intention: i, description: decrire(i, new Date()) });
    }
  };

  const confirmer = async () => {
    if (!attente) return;
    setOccupe(true);
    const db = getDb();
    try {
      const r = await executer(db, attente.intention);
      const msg = r.xp > 0 ? `${r.message} +${r.xp} XP.` : r.message;
      await journaliser(db, attente.texte, msg, "fait");
      toast(r.xp > 0 ? `C'est fait · +${r.xp} XP` : "C'est fait");
    } catch (e) {
      await journaliser(db, attente.texte, `Pas enregistré : ${e instanceof Error ? e.message : "erreur inconnue"}`, "erreur");
    } finally {
      setOccupe(false);
      setAttente(null);
    }
  };

  const annuler = async () => {
    if (attente) await journaliser(getDb(), attente.texte, "Annulé, rien n'a été enregistré.", "annule");
    setAttente(null);
  };

  const parler = () => {
    const r = reco.current;
    if (!r) return;
    if (ecoute) return r.stop();
    r.lang = "fr-FR";
    r.interimResults = false;
    r.maxAlternatives = 1;
    r.onresult = (e) => {
      const t = e.results[0]?.[0]?.transcript ?? "";
      setTexte(t);
      void envoyer(t);
    };
    r.onerror = (e) => toast(e.error === "not-allowed" ? "Micro refusé : autorise-le dans les réglages du navigateur." : "Je n'ai rien entendu, réessaie.");
    r.onend = () => setEcoute(false);
    setEcoute(true);
    r.start();
  };

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">Assistant</h1>
        <p className="text-sm text-muted">
          Dis ou écris ce que tu as fait. Je te montre ce que je vais enregistrer, tu confirmes. Fonctionne sans internet et sans abonnement.
        </p>
      </header>

      <Card>
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void envoyer(texte);
          }}
        >
          <input
            aria-label="Ta commande"
            className={cx(classeSaisie, "flex-1")}
            value={texte}
            onChange={(e) => setTexte(e.target.value)}
            placeholder="J'ai dépensé 45 € d'essence"
            enterKeyHint="send"
          />
          {vocal && (
            <button
              type="button"
              onClick={parler}
              aria-label={ecoute ? "Arrêter l'écoute" : "Parler"}
              aria-pressed={ecoute}
              className={cx(
                "flex size-11 shrink-0 items-center justify-center rounded-xl border",
                ecoute ? "animate-pulse border-danger bg-danger/15 text-danger" : "border-line bg-surface text-fg hover:bg-card-hover",
              )}
            >
              {ecoute ? <MicOff className="size-5" /> : <Mic className="size-5" />}
            </button>
          )}
          <Bouton variante="primaire" type="submit" aria-label="Envoyer" className="w-11 shrink-0 px-0">
            <Send className="size-4" />
          </Bouton>
        </form>
        {vocal === false && (
          <p className="mt-2 text-xs text-muted">La dictée intégrée n&apos;est pas disponible sur ce navigateur. Sur iPhone, touche le micro du clavier pour dicter ta phrase.</p>
        )}
        {vocal && <p className="mt-2 text-xs text-muted">La dictée utilise la reconnaissance vocale de ton navigateur (elle peut passer par les serveurs d&apos;Apple ou de Google).</p>}

        {attente && (
          <div className="mt-4 flex flex-col gap-3 rounded-xl border border-primary/40 bg-primary/10 p-3" data-testid="confirmation">
            <p className="text-sm">
              <strong>Je vais :</strong> {attente.description}
            </p>
            {attente.intention.type === "operation" && !attente.intention.sur && (
              <p className="text-xs text-warning">Je ne suis pas sûr de la catégorie : tu pourras la corriger dans Finances.</p>
            )}
            <div className="flex gap-2">
              <Bouton variante="primaire" onClick={confirmer} disabled={occupe}>
                <Check className="size-4" /> Confirmer
              </Bouton>
              <Bouton onClick={annuler} disabled={occupe}>
                <X className="size-4" /> Annuler
              </Bouton>
            </div>
          </div>
        )}
      </Card>

      <Card titre="Exemples">
        <div className="flex flex-wrap gap-2">
          {EXEMPLES.map((e) => (
            <button key={e} type="button" onClick={() => setTexte(e)} className="min-h-11 rounded-xl border border-dashed border-line px-3 text-left text-sm text-muted hover:text-fg">
              {e}
            </button>
          ))}
        </div>
      </Card>

      <Card
        titre="Historique"
        action={
          commandes.length > 0 && (
            <Bouton variante="fantome" onClick={() => effacerHistorique(getDb())}>
              <Trash2 className="size-4" /> Effacer
            </Bouton>
          )
        }
      >
        {commandes.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-muted">
            <Bot className="size-4" /> Tes échanges apparaîtront ici.
          </p>
        ) : (
          <ul className="flex flex-col gap-3" data-testid="historique">
            {commandes.map((c) => (
              <li key={c.id} className="flex flex-col gap-1">
                <p className="max-w-[90%] self-end rounded-2xl rounded-br-sm bg-primary/15 px-3 py-2 text-sm">{c.texte}</p>
                <p
                  className={cx(
                    "max-w-[90%] rounded-2xl rounded-bl-sm px-3 py-2 text-sm",
                    c.statut === "erreur" ? "bg-danger/10 text-danger" : c.statut === "fait" ? "bg-success/10" : "bg-surface",
                  )}
                >
                  {c.reponse}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
