# Level Up 2027 — règles du projet

Application personnelle de progression (PWA « local d'abord »). Propriétaire : Lucas, débutant en programmation : expliquer simplement, en français.

## Architecture
- Next.js (App Router) en **export statique** (`output: "export"`) : aucun serveur, hébergeable gratuitement partout. Pas de Server Actions, cookies, rewrites, ni services propres à Vercel (KV, Blob, Postgres, Edge Config, Cron, Analytics).
- Données : **une seule base locale** IndexedDB via Dexie (`src/lib/db.ts`). Chaque table a `id` + `updatedAt` ; les suppressions laissent une trace dans `tombstones` (future synchro Supabase gratuite).
- Toute modification passe par les **actions centralisées** de `src/lib/actions.ts` (phase 1) `src/lib/actions-sport.ts` (habitudes, sport, journal, missions) `src/lib/actions-vie.ts` (finances, épargne, achats, dressing, vie perso) et `src/lib/actions-business.ts` (prospects, devis, contenus), validées par Zod (`src/lib/schemas.ts`). L'interface ne modifie jamais la base directement.
- XP : uniquement via `gagnerXp` / `annulerXp` (`src/lib/xp-actions.ts`), dans la transaction de l'action ; id = `type:sourceId` (idempotent), annulation = statut « annule ».
- Mise en ligne : GitHub Pages via `.github/workflows/pages.yml` (préfixe `NEXT_PUBLIC_BASE_PATH`). Tout chemin public absolu passe par `avecBase()`.
- Calculs purs et testés dans `src/lib/` (dates, compteur annuel, objectifs, citations, coach, `finances.ts`, `vie.ts`). Les fonctions de date prennent `now` en paramètre.
- Argent : montants en **centimes entiers**, champ `espace` perso/pro sur tout, aucun total qui mélange les deux. Une épargne prévue n'est jamais un versement. Aucun paiement/achat automatique.
- Assistant : `src/lib/assistant.ts` (compréhension par règles, sans IA externe) + `assistant-actions.ts` (exécution via les actions existantes, seulement après confirmation ; jamais « fait » avant réussite).
- Business : CA de l'objectif = revenus PRO encaissés (`syncObjectifCA`). L'app ne publie et n'envoie jamais rien : elle prépare des textes à copier.
- Coach : `coach-proactif.ts` (propositions avec id stable + bilans) ; réponses mémorisées via `actions-coach.ts` (table `coach`). Le coach ne modifie jamais rien d'autre.
- Sécurité : CSP dans `src/app/layout.tsx` (connect-src 'self'). Pour la synchro Supabase (phase 6), ajouter le domaine Supabase à connect-src.
- Hors ligne : `scripts/build-sw.mjs` génère `out/sw.js` après le build.

## Design
Tokens DARK PREMIUM dans `src/app/globals.css` (`bg-fond`, `bg-surface`, `bg-card`, `text-fg`, `text-muted`, `border-line`, `primary`, `success`, `warning`, `danger`). Jamais de couleur en dur. Cibles tactiles ≥ 44 px. Vérifier 375 px et 1280 px.

## Vérification
`npm run verifier` = types + lint + tests unitaires (Vitest) + build + tests de parcours (Playwright, mobile et ordinateur, mode avion inclus). Un bug corrigé = un test. Ne jamais désactiver un test.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
