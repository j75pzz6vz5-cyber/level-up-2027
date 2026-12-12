import { type Page, expect, test } from "@playwright/test";

const PAGES = ["/", "/objectifs/", "/journal/", "/parametres/", "/sport/", "/finances/"];

async function pasDeDebordement(page: Page) {
  const largeur = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(largeur, "la page déborde horizontalement").toBeLessThanOrEqual(0);
}

async function ouvrirEspace(page: Page, nom: string, isMobile: boolean) {
  if (isMobile) {
    const direct = page.getByRole("navigation", { name: "Navigation principale" }).getByRole("link", { name: nom });
    if (await direct.count()) return direct.click();
    await page.getByRole("button", { name: "Plus", exact: true }).click();
    return page.getByRole("dialog").getByRole("link", { name: nom }).click();
  }
  await page.getByRole("navigation", { name: "Espaces" }).getByRole("link", { name: nom }).click();
}

test("compteur avant 2027 : 26 jours le 6 décembre 2026", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 6, 10));
  await page.goto("/");
  await expect(page.getByTestId("compteur-jours")).toHaveText("26");
  await expect(page.getByText("jours avant le 1er janvier 2027")).toBeVisible();
});

test("compteur pendant 2027 : 365 le 1er janvier", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2027, 0, 1, 8));
  await page.goto("/");
  await expect(page.getByTestId("compteur-jours")).toHaveText("365");
  await expect(page.getByText("restants jusqu'au 31 décembre")).toBeVisible();
});

test("compteur après 2027 : proposer une nouvelle année", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2028, 0, 3, 8));
  await page.goto("/");
  await expect(page.getByRole("link", { name: /Préparer une nouvelle année/ })).toBeVisible();
});

test("toutes les pages s'affichent sans débordement", async ({ page }) => {
  for (const p of PAGES) {
    await page.goto(p);
    await expect(page.locator("main h1")).toBeVisible();
    await pasDeDebordement(page);
  }
});

test("rituel du matin : les priorités survivent au rechargement", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Commencer ma journée" }).click();
  await page.getByLabel("Priorité 1").fill("Séance haut du corps");
  await page.getByLabel("Priorité 2").fill("Appeler un prospect");
  await page.getByRole("button", { name: "C'est parti" }).click();
  await page.getByRole("button", { name: /Séance haut du corps/ }).click();
  await expect(page.getByRole("button", { name: /Séance haut du corps/ })).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(page.getByRole("button", { name: /Séance haut du corps/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: /Appeler un prospect/ })).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("button", { name: "Commencer ma journée" })).toHaveCount(0);
});

test("rituel du soir : le bilan apparaît dans le journal", async ({ page, isMobile }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Faire mon bilan du soir" }).click();
  await page.getByLabel("Ce que j'ai accompli").fill("Séance faite");
  await page.getByRole("button", { name: /4\s*Bonne/ }).click();
  await page.getByLabel("Ce que je veux améliorer demain").fill("Me coucher plus tôt");
  await page.getByRole("button", { name: "Enregistrer mon bilan" }).click();
  await expect(page.getByText("Bilan enregistré · humeur 4/5")).toBeVisible();
  await ouvrirEspace(page, "Journal", isMobile);
  await expect(page.getByText("Me coucher plus tôt")).toBeVisible();
  await expect(page.getByText("Humeur 4/5")).toBeVisible();
});

test("objectifs : 4 domaines, étapes et progression persistantes", async ({ page }) => {
  await page.goto("/objectifs/");
  for (const d of ["Physique et sport", "Entrepreneuriat — ClairetNet'Eco43", "Style et image", "Vie personnelle et expériences"]) {
    await expect(page.getByRole("heading", { name: d })).toBeVisible();
  }
  await page.getByRole("button", { name: /Organiser des voyages/ }).click();
  const panneau = page.getByRole("dialog");
  for (const e of ["Choisir la destination", "Réserver"]) {
    await panneau.getByLabel("Nouvelle étape").fill(e);
    await panneau.getByRole("button", { name: "Ajouter l'étape" }).click();
  }
  await panneau.getByRole("button", { name: "Cocher Choisir la destination" }).click();
  await panneau.getByRole("button", { name: "Fermer" }).click();
  await expect(page.getByRole("button", { name: /Organiser des voyages/ })).toContainText("1 / 2 étapes");
  await expect(page.getByRole("button", { name: /Organiser des voyages/ })).toContainText("50 %");
  await page.reload();
  await expect(page.getByRole("button", { name: /Organiser des voyages/ })).toContainText("1 / 2 étapes");
});

test("objectifs : modifier une valeur, créer puis supprimer un objectif", async ({ page }) => {
  await page.goto("/objectifs/");
  await page.getByRole("button", { name: /Réussir un trail de 15 km/ }).click();
  await page.getByRole("dialog").getByLabel("Actuel").fill("6");
  await page.getByRole("dialog").getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByRole("button", { name: /Réussir un trail de 15 km/ })).toContainText("6 / 15 km");
  await expect(page.getByRole("button", { name: /Réussir un trail de 15 km/ })).toContainText("40 %");

  await page.getByRole("tab", { name: "Style et image" }).click();
  await page.getByRole("button", { name: "Ajouter" }).click();
  await page.getByRole("dialog").getByLabel("Titre").fill("Trouver une veste en laine");
  await page.getByRole("dialog").getByRole("button", { name: "Créer l'objectif" }).click();
  await page.getByRole("button", { name: /Trouver une veste en laine/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Supprimer l'objectif" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Supprimer", exact: true }).click();
  await expect(page.getByRole("button", { name: /Trouver une veste en laine/ })).toHaveCount(0);
});

test("phrase du jour : favori et phrase perso", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Ajouter aux favoris" }).click();
  await expect(page.getByRole("button", { name: "Retirer des favoris" })).toBeVisible();
  await page.goto("/parametres/");
  await expect(page.getByText("Mes favoris (1)")).toBeVisible();
  await page.getByLabel("Ajouter ma propre phrase").fill("Chaque séance compte.");
  await page.getByRole("button", { name: "Ajouter", exact: true }).click();
  await expect(page.getByText("Mes phrases (1)")).toBeVisible();
});

test("export puis import restaure les données", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Commencer ma journée" }).click();
  await page.getByLabel("Priorité 1").fill("Priorité sauvegardée");
  await page.getByRole("button", { name: "C'est parti" }).click();
  await expect(page.getByRole("button", { name: /Priorité sauvegardée/ })).toBeVisible();
  await page.goto("/parametres/");
  const [telechargement] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Exporter mes données" }).click()]);
  const chemin = await telechargement.path();
  expect(telechargement.suggestedFilename()).toMatch(/^level-up-2027-sauvegarde-\d{4}-\d{2}-\d{2}\.json$/);

  // On efface tout, puis on restaure.
  await page.evaluate(() => new Promise((ok) => { const r = indexedDB.deleteDatabase("level-up-2027"); r.onsuccess = r.onerror = r.onblocked = () => ok(null); }));
  await page.goto("/parametres/");
  await page.getByTestId("import-fichier").setInputFiles(chemin);
  await expect(page.getByText(/22 objectifs/)).toBeVisible();
  await page.getByRole("button", { name: "Remplacer mes données" }).click();
  await expect(page.getByText("Données restaurées.")).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("button", { name: /Priorité sauvegardée/ })).toBeVisible();
});

test("un fichier invalide est refusé sans rien modifier", async ({ page }) => {
  await page.goto("/parametres/");
  await page.getByTestId("import-fichier").setInputFiles({ name: "faux.json", mimeType: "application/json", buffer: Buffer.from('{"app":"autre"}') });
  await expect(page.getByText(/n'est pas une sauvegarde Level Up valide/)).toBeVisible();
});

test("mode avion : l'app s'ouvre et garde les données sans réseau", async ({ page, context, isMobile }) => {
  await page.goto("/");
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload(); // la page est maintenant servie par le service worker
  await page.getByRole("button", { name: "Commencer ma journée" }).click();
  await page.getByLabel("Priorité 1").fill("Hors ligne OK");
  await page.getByRole("button", { name: "C'est parti" }).click();
  await expect(page.getByRole("button", { name: /Hors ligne OK/ })).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("button", { name: /Hors ligne OK/ })).toBeVisible();
  await expect(page.getByText(/Hors ligne — tout continue/)).toBeVisible();
  await ouvrirEspace(page, "Objectifs", isMobile);
  await expect(page.getByRole("heading", { name: "Physique et sport" })).toBeVisible();
  await page.goto("/parametres/");
  await expect(page.getByRole("heading", { name: "Paramètres", level: 1 })).toBeVisible();
  for (const [p, titre] of [["/finances/", "Finances"], ["/business/", "Business"], ["/assistant/", "Assistant"], ["/bilans/", "Bilans"], ["/sport/", "Sport & Physique"]]) {
    await page.goto(p);
    await expect(page.getByRole("heading", { name: titre, level: 1 })).toBeVisible();
  }
  await context.setOffline(false);
});
