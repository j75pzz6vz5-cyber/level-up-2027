# Level Up 2027

Ton assistant personnel de progression : Mon Jour, objectifs, rituels, et bientôt sport, finances, habitudes, XP…
Application web installable (PWA), **gratuite**, qui marche **sans internet** : tes données restent sur ton appareil.

## En ligne

**https://j75pzz6vz5-cyber.github.io/level-up-2027/** — mise à jour automatiquement à chaque modification (GitHub Pages, gratuit).
Sur iPhone : ouvrir dans Safari → Partager → « Sur l'écran d'accueil ».

## État : phases 1 à 5, 7 et 8 terminées (reste la phase 6 : comptes externes)

| Fonctionne | Pas encore |
|---|---|
| Mon Jour : compteur 2027, phrase du jour, priorités, séance du jour, habitudes, missions, prochains événements | Notifications quand l'app est fermée (avec la synchro) |
| Objectifs : 4 domaines préchargés, étapes, progression, rythme | |
| XP : journal des gains, anti-doublon, plafonds par jour, barème réglable, niveaux par domaine, badges | Connexion bancaire, Facebook (phase 6, demande tes comptes) |
| Sport : matériel activable, 40 exercices, générateur de programme, suivi série par série, plan trail 15 km | Synchro iPhone ↔ PC (Supabase gratuit) |
| Habitudes, planning de la semaine, journal libre | Illustrations des exercices |
| Finances perso / pro séparées : revenus, dépenses, charges fixes, budgets avec alertes 70/90/100 %, doublons détectés | |
| Épargne : restant, mois nécessaires, date prévue, effort à faire ; seuls les versements réels comptent | |
| Mes Achats : mois proposé et expliqué (20 % gardés pour les imprévus), accepté par toi | |
| Style & Dressing (pièces, manquants → achats, tenues), Vie perso (voyages, expériences, relations, souvenirs) | |
| Assistant : phrases en français (dépense, revenu, épargne, course, activité, habitude, note, achat, priorité, questions), confirmation avant d'agir, dictée si le navigateur la permet, historique | |
| Business ClairetNet'Eco43 : prospects (10 statuts, historique), réponse proposée à copier, devis ligne par ligne, CA signé / facturé / encaissé, objectif 1 000 € relié à l'encaissé, relances, idées de vidéos ; rien n'est envoyé ni publié par l'app | |
| Coach proactif sur Mon Jour (activité délaissée, course, budgets, épargne du mois, achats prévus, relations, business) avec réponses mémorisées ; bilans semaine / mois / année comparés | |
| Sécurité : politique de contenu stricte (aucune donnée ne peut partir vers un autre site), aucune clé ni mot de passe dans le code, écran d'erreur et page 404 en français, stockage persistant demandé | |
| Sauvegarde JSON (format 6, anciennes sauvegardes acceptées), mode hors ligne | |

## Lancer l'app sur ton ordinateur (pas à pas)

**À faire une seule fois :**

1. Installe **Node.js** (version « LTS ») : https://nodejs.org → bouton vert, puis suivant, suivant…
2. Installe **Git** : https://git-scm.com/downloads (options par défaut).
3. Ouvre un **terminal** : sous Windows, menu Démarrer → tape « PowerShell » → Entrée. Sur Mac : application « Terminal ».
4. Vérifie l'installation en tapant (Entrée après chaque ligne) :
   ```
   node -v
   git --version
   ```
   Tu dois voir deux numéros de version (Node 20.9 ou plus).
5. Télécharge le projet (une fenêtre GitHub peut s'ouvrir : connecte-toi) :
   ```
   git clone https://github.com/j75pzz6vz5-cyber/level-up-2027.git
   cd level-up-2027
   npm install
   ```

**Ensuite, à chaque fois :**

```
cd level-up-2027
npm run dev
```
Ouvre **http://localhost:3000** dans Chrome ou Edge. Pour arrêter : `Ctrl + C` dans le terminal.

Pour récupérer les nouveautés : `git pull` puis `npm install`.

### Tester la version finale (avec le mode hors ligne)

```
npm run build
npm run preview
```
Ouvre **http://localhost:4173**. Recharge une fois, puis coupe le Wi-Fi : l'app continue de fonctionner.

## Commandes utiles

| Commande | Rôle |
|---|---|
| `npm run dev` | App en mode développement (http://localhost:3000) |
| `npm test` | Tests des calculs (compteur, objectifs, sauvegarde…) |
| `npm run build` | Construit la version finale dans `out/` |
| `npm run preview` | Sert la version finale (http://localhost:4173) |
| `npx playwright install chromium` puis `npm run test:e2e` | Tests de parcours mobile + ordinateur |
| `npm run verifier` | Tout vérifier d'un coup |

## Où sont les choses

```
src/app/            les écrans (Mon Jour = page.tsx, objectifs/, journal/, parametres/, [espace]/ = espaces à venir)
src/components/     éléments d'interface partagés (navigation, cartes, panneaux)
src/lib/            la logique : base locale, calculs, actions, sauvegarde
tests/unit/         tests des calculs        tests/e2e/   tests de parcours
scripts/            icônes, mode hors ligne, petit serveur local
```

## Choix techniques (en bref)

- **Next.js + TypeScript + Tailwind**, exporté en **site statique** : pas de serveur à payer, hébergeable gratuitement chez Cloudflare Pages, Vercel, Netlify… sans rien changer.
- **IndexedDB (Dexie)** : une seule base locale partagée par tous les modules. **Zod** vérifie chaque donnée.
- **Service worker** maison : l'app entière est gardée sur l'appareil pour le mode avion.
- Aucune clé d'API, aucun abonnement.
