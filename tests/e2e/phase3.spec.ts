import { type Page, expect, test } from "@playwright/test";

async function pasDeDebordement(page: Page) {
  const l = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(l, "la page déborde horizontalement").toBeLessThanOrEqual(0);
}

const dialogue = (page: Page) => page.getByRole("dialog");

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(2027, 2, 15, 12)); // 15 mars 2027
});

test("pages de la phase 3 sans débordement", async ({ page }) => {
  for (const p of ["/finances/", "/achats/", "/style/", "/vie/"]) {
    await page.goto(p);
    await expect(page.locator("main h1")).toBeVisible();
    await pasDeDebordement(page);
  }
});

test("finances : revenu, budget, alerte 70 % une seule fois, perso et pro séparés", async ({ page }) => {
  await page.goto("/finances/");
  await page.getByRole("button", { name: "Budget", exact: true }).click();
  await dialogue(page).getByLabel("Catégorie").selectOption("essence");
  await dialogue(page).getByLabel("Plafond par mois").fill("100");
  await dialogue(page).getByRole("button", { name: "Enregistrer" }).click();

  await page.getByRole("button", { name: "Opération" }).click();
  await dialogue(page).getByRole("radio", { name: "Revenu" }).click();
  await dialogue(page).getByLabel("Montant").fill("2000");
  await dialogue(page).getByLabel("Libellé").fill("Salaire mars");
  await dialogue(page).getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByTestId("chiffre-Revenus")).toContainText("2 000,00");

  await page.getByRole("button", { name: "Opération" }).click();
  await dialogue(page).getByLabel("Montant").fill("75");
  await dialogue(page).getByLabel("Libellé").fill("Station essence");
  await expect(dialogue(page).getByLabel("Catégorie")).toHaveValue("essence");
  await dialogue(page).getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Essence : 70 % utilisés" })).toBeVisible();
  await page.getByRole("alert").getByRole("button", { name: "OK" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Budget" })).toHaveCount(0);

  // même montant le même jour : doublon détecté
  await page.getByRole("button", { name: "Opération" }).click();
  await dialogue(page).getByLabel("Montant").fill("75");
  await dialogue(page).getByLabel("Libellé").fill("Station essence");
  await dialogue(page).getByRole("button", { name: "Enregistrer" }).click();
  await expect(dialogue(page).getByText(/C'est un doublon/)).toBeVisible();
  await dialogue(page).getByRole("button", { name: "Oui, ne rien ajouter" }).click();
  await expect(page.getByTestId("chiffre-Dépenses")).toContainText("75,00");

  await page.getByRole("radio", { name: "Pro (entreprise)" }).click();
  await expect(page.getByTestId("chiffre-Revenus")).toContainText("0,00");
  await expect(page.getByTestId("chiffre-Dépenses")).toContainText("0,00");
});

test("épargne : 2 500 €, 400 € déjà, 200 €/mois → 2 100 € restants et 11 mois ; versement = +25 XP", async ({ page }) => {
  await page.goto("/finances/");
  await page.getByRole("button", { name: "Objectif", exact: true }).click();
  await dialogue(page).getByLabel("Nom", { exact: true }).fill("New York");
  await dialogue(page).getByLabel("Montant visé").fill("2500");
  await dialogue(page).getByLabel("Déjà économisé").fill("400");
  await dialogue(page).getByLabel("Épargne prévue par mois").fill("200");
  await dialogue(page).getByRole("button", { name: "Enregistrer" }).click();
  const carte = page.getByTestId("epargne").filter({ hasText: "New York" });
  await expect(carte.getByTestId("epargne-resume")).toContainText("2 100,00");
  await expect(carte.getByTestId("epargne-resume")).toContainText("11 mois");

  await carte.getByRole("button", { name: "Versement réel" }).click();
  await dialogue(page).getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByRole("status").filter({ hasText: "+25 XP" })).toBeVisible();
  await expect(carte.getByTestId("epargne-resume")).toContainText("1 900,00");
});

test("achats : une proposition de mois expliquée, acceptée par l'utilisateur", async ({ page }) => {
  await page.goto("/finances/");
  await page.getByRole("button", { name: "Opération" }).click();
  await dialogue(page).getByRole("radio", { name: "Revenu" }).click();
  await dialogue(page).getByLabel("Montant").fill("1500");
  await dialogue(page).getByLabel("Libellé").fill("Salaire");
  await dialogue(page).getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByTestId("chiffre-Revenus")).toContainText("1 500");

  await page.goto("/achats/");
  await page.getByRole("button", { name: "Article" }).click();
  await dialogue(page).getByLabel("Article").fill("Veste");
  await dialogue(page).getByLabel("Prix estimé").fill("300");
  await dialogue(page).getByRole("button", { name: "Enregistrer" }).click();
  const a = page.getByTestId("achat").filter({ hasText: "Veste" });
  await expect(a.getByTestId("explication")).toContainText("imprévus");
  await a.getByRole("button", { name: "Accepter ce mois" }).click();
  await expect(a.getByText(/Prévu en avril 2027/)).toBeVisible();
});

test("dressing et vie perso : ajout, vers Mes Achats, relation à contacter", async ({ page }) => {
  await page.goto("/style/");
  await page.getByRole("radio", { name: /Manquants/ }).click();
  await page.getByRole("button", { name: "Vêtement manquant" }).click();
  await dialogue(page).getByLabel("Nom").fill("Chemise blanche");
  await dialogue(page).getByLabel("Prix estimé").fill("40");
  await dialogue(page).getByRole("button", { name: "Enregistrer" }).click();
  await page.getByRole("button", { name: "Vers Mes Achats" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Ajouté à Mes Achats" })).toBeVisible();
  await page.goto("/achats/");
  await expect(page.getByTestId("achat").filter({ hasText: "Chemise blanche" })).toBeVisible();

  await page.goto("/vie/");
  await page.getByRole("button", { name: "Ajouter" }).click();
  await dialogue(page).getByLabel("Catégorie").selectOption("relation");
  await dialogue(page).getByLabel("Prénom").fill("Mamie");
  await dialogue(page).getByLabel("Dernier contact").fill("2027-02-01");
  await dialogue(page).getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("Dernier contact il y a 42 jours")).toBeVisible();
  await page.getByRole("button", { name: "C'est fait" }).click();
  await expect(page.getByText("Prendre des nouvelles")).toHaveCount(0);
});
