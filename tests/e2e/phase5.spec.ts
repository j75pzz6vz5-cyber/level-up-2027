import { type Page, expect, test } from "@playwright/test";

async function pasDeDebordement(page: Page) {
  const l = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(l, "la page déborde horizontalement").toBeLessThanOrEqual(0);
}
const dialogue = (page: Page) => page.getByRole("dialog");

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(2027, 2, 15, 12));
});

test("business : prospect → réponse proposée → devis → encaissé ; l'objectif 1 000 € avance, rien en perso", async ({ page }) => {
  await page.goto("/business/");
  await expect(page.locator("main h1")).toHaveText("Business");
  await pasDeDebordement(page);

  await page.getByRole("button", { name: "Prospect", exact: true }).click();
  await dialogue(page).getByLabel("Nom ou pseudo").fill("Mme Martin");
  await dialogue(page).getByLabel("Prestation").fill("Terrasse");
  await dialogue(page).getByRole("button", { name: "Enregistrer" }).click();

  await page.getByRole("radio", { name: /Prospects/ }).click();
  await page.getByRole("button", { name: /Mme Martin/ }).click();
  await expect(dialogue(page).getByText(/pourriez-vous m'envoyer la commune/)).toBeVisible();
  await dialogue(page).getByRole("button", { name: "Créer un devis" }).click();
  await dialogue(page).getByLabel("Quantité ligne 1").fill("40");
  await dialogue(page).locator("#prix-0").fill("3,50");
  await expect(dialogue(page).getByTestId("total-devis")).toContainText("140,00");
  await dialogue(page).getByRole("button", { name: "Enregistrer" }).click();

  await page.getByRole("radio", { name: "Devis" }).click();
  const d = page.getByTestId("devis").first();
  await expect(d).toContainText("D-2027-001");
  await d.getByRole("button", { name: "Je l'ai envoyé" }).click();
  await expect(page.getByRole("status").filter({ hasText: "+30 XP" })).toBeVisible();
  await d.getByRole("button", { name: "Accepté", exact: true }).click();
  await d.getByRole("button", { name: "Payé (encaissé)" }).click();
  await expect(d).toContainText("Encaissé");

  await page.getByRole("radio", { name: "Résumé" }).click();
  await expect(page.getByTestId("ca-CA signé")).toContainText("140");
  await expect(page.getByTestId("ca-CA encaissé")).toContainText("140");

  await page.goto("/objectifs/");
  await expect(page.getByText(/140\s*\/\s*1\s?000/).first()).toBeVisible();

  await page.goto("/finances/");
  await expect(page.getByTestId("chiffre-Revenus")).toContainText("0,00");
  await page.getByRole("radio", { name: "Pro (entreprise)" }).click();
  await expect(page.getByTestId("chiffre-Revenus")).toContainText("140,00");
});

test("contenus : idée préparée puis marquée publiée par Lucas", async ({ page }) => {
  await page.goto("/business/");
  await page.getByRole("radio", { name: "Contenus" }).click();
  await page.getByRole("button", { name: "Préparer" }).first().click();
  await dialogue(page).getByRole("button", { name: "Enregistrer" }).click();
  await page.getByRole("button", { name: "J'ai publié" }).click();
  await expect(page.getByText("Publié", { exact: true })).toBeVisible();
  await pasDeDebordement(page);
});
