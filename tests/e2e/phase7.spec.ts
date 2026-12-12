import { type Page, expect, test } from "@playwright/test";

async function pasDeDebordement(page: Page) {
  const l = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(l, "la page déborde horizontalement").toBeLessThanOrEqual(0);
}

test("coach : propose une activité délaissée, mémorise « pas cette semaine » ; bilans chiffrés", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2027, 2, 1, 12));
  await page.goto("/assistant/");
  await page.getByLabel("Ta commande").fill("J'ai fait 1 h de paddle");
  await page.getByRole("button", { name: "Envoyer" }).click();
  await page.getByRole("button", { name: "Confirmer" }).click();
  await expect(page.getByTestId("historique")).toContainText("Activité enregistrée");

  await page.clock.setFixedTime(new Date(2027, 2, 24, 12));
  await page.goto("/");
  const coach = page.getByTestId("coach");
  const paddle = coach.locator("li").filter({ hasText: "paddle" });
  await expect(paddle).toContainText("23 jours");
  await paddle.getByRole("button", { name: "Pas cette semaine" }).click();
  await expect(coach.locator("li").filter({ hasText: "paddle" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("Ton coach")).toBeVisible();
  await expect(page.locator("li").filter({ hasText: "Une séance de paddle" })).toHaveCount(0);
  await pasDeDebordement(page);

  await page.goto("/bilans/");
  await page.getByRole("radio", { name: "Mois" }).click();
  await expect(page.getByTestId("periode")).toHaveText("Mars 2027");
  await expect(page.getByTestId("stat-Activités")).toHaveText("1");
  await page.getByRole("button", { name: "Période précédente" }).click();
  await expect(page.getByTestId("stat-Activités")).toHaveText("0");
  await pasDeDebordement(page);
});
