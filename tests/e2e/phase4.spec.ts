import { type Page, expect, test } from "@playwright/test";

async function pasDeDebordement(page: Page) {
  const l = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(l, "la page déborde horizontalement").toBeLessThanOrEqual(0);
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(2027, 2, 15, 12));
});

async function dire(page: Page, phrase: string) {
  await page.getByLabel("Ta commande").fill(phrase);
  await page.getByRole("button", { name: "Envoyer" }).click();
}

test("assistant : confirmation avant d'agir, puis réponse sur les vraies données", async ({ page }) => {
  await page.goto("/assistant/");
  await expect(page.locator("main h1")).toHaveText("Assistant");
  await pasDeDebordement(page);

  await dire(page, "J'ai reçu 1 800 € de salaire");
  await expect(page.getByTestId("confirmation")).toContainText("Enregistrer un revenu de 1 800,00");
  await page.getByRole("button", { name: "Confirmer" }).click();
  await expect(page.getByTestId("historique")).toContainText("C'est noté");

  await dire(page, "J'ai dépensé 45 € d'essence");
  await expect(page.getByTestId("confirmation")).toContainText("Essence");
  await page.getByRole("button", { name: "Annuler" }).click();
  await expect(page.getByTestId("historique")).toContainText("rien n'a été enregistré");

  await dire(page, "Combien il me reste ce mois-ci ?");
  await expect(page.getByTestId("historique").locator("li").first()).toContainText("1 800,00");

  await dire(page, "J'ai couru 5 km en 30 minutes");
  await page.getByRole("button", { name: "Confirmer" }).click();
  await expect(page.getByRole("status").filter({ hasText: "+40 XP" })).toBeVisible();

  await dire(page, "il fait beau");
  await expect(page.getByTestId("historique").locator("li").first()).toContainText("Je n'ai pas compris");

  await page.goto("/finances/");
  await expect(page.getByTestId("chiffre-Revenus")).toContainText("1 800,00");
  await expect(page.getByTestId("chiffre-Dépenses")).toContainText("0,00");
});
