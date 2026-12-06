# Level Up 2027

Ton assistant personnel de progression : Mon Jour, objectifs, rituels, et bientôt sport, finances, habitudes, XP…
Application web installable (PWA), **gratuite**, qui marche **sans internet** : tes données restent sur ton appareil.

## État : Phase 1 (fondations)

| Fonctionne | Pas encore |
|---|---|
| Mon Jour : date, compteur avant / pendant / après 2027, anneau de progression | Séances, habitudes, missions, événements (phase 2) |
| Phrase du jour (52 phrases, 8 thèmes), favoris, phrases perso | XP, niveaux, badges (phase 2) |
| Rituel du matin (3 priorités) et du soir (bilan, humeur) | Finances, achats, style (phase 3) |
| Objectifs : 4 domaines préchargés, modifiables, étapes, progression, rythme | Assistant vocal (phase 4) |
| Alertes et suggestions calculées sur tes vraies données | Synchro iPhone ↔ PC (Supabase gratuit, à venir) |
| Journal de tes bilans | Mise en ligne (nécessaire pour installer sur iPhone) |
| Export / import de sauvegarde JSON, mode hors ligne | |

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
