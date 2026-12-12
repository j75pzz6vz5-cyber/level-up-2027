import { type Page, expect, test } from "@playwright/test";

async function pasDeDebordement(page: Page) {
  const l = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(l, "la page déborde horizontalement").toBeLessThanOrEqual(0);
}

/** Attend que toutes les écritures en cours dans la base soient enregistrées (avant de quitter la page). */
async function attendreEcritures(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((ok, ko) => {
        const r = indexedDB.open("level-up-2027");
        r.onsuccess = () => {
          const t = r.result.transaction(["xpEvents", "habits", "habitLogs", "workouts"], "readwrite");
          t.oncomplete = () => {
            r.result.close();
            ok();
          };
          t.onerror = () => ko(t.error);
        };
      }),
  );
}

async function xpTotal(page: Page) {
  await attendreEcritures(page);
  await page.goto("/challenges/");
  return Number((await page.getByTestId("xp-total").innerText()).replace(/\D/g, ""));
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(2027, 0, 4, 18)); // lundi 4 janvier 2027
});

test("les nouvelles pages s'affichent sans débordement", async ({ page }) => {
  for (const p of ["/habitudes/", "/sport/", "/challenges/", "/planning/", "/journal/", "/parametres/"]) {
    await page.goto(p);
    await expect(page.locator("main h1")).toBeVisible();
    await pasDeDebordement(page);
  }
});

test("habitude : cocher donne +10 XP une seule fois, décocher la retire", async ({ page }) => {
  await page.goto("/habitudes/");
  await page.getByRole("button", { name: /Lire 20 minutes/ }).click();
  await page.getByRole("button", { name: "Cocher Lire 20 minutes" }).click();
  await expect(page.getByRole("status").filter({ hasText: "+10 XP" })).toBeVisible();
  expect(await xpTotal(page)).toBe(10);
  await page.goto("/habitudes/");
  await page.getByRole("button", { name: "Décocher Lire 20 minutes" }).click();
  await expect(page.getByRole("button", { name: "Cocher Lire 20 minutes" })).toBeVisible();
  expect(await xpTotal(page)).toBe(0);
});

test("séance : programme, séries, fin = +50 XP ; annulée = 0 XP", async ({ page }) => {
  await page.goto("/sport/");
  await page.getByRole("button", { name: "Créer mon programme" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Créer le programme" }).click();
  await expect(page.getByText(/Débutant · Prendre du muscle · 3 séances/)).toBeVisible();
  await page.getByRole("button", { name: "Démarrer" }).first().click();
  await page.getByLabel("Série 1 : charge (kg)").first().fill("10");
  await page.getByLabel("Série 1 : répétitions").first().fill("10");
  await page.getByRole("button", { name: "Valider la série 1" }).first().click();
  await page.getByRole("button", { name: "Terminer la séance" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Enregistrer la séance" }).click();
  await expect(page.getByRole("status").filter({ hasText: "+50 XP" })).toBeVisible();
  expect(await xpTotal(page)).toBe(50);

  await page.goto("/sport/");
  await page.getByRole("tab", { name: "Historique" }).click();
  await page.getByRole("button", { name: /^Annuler / }).first().click();
  await page.getByRole("button", { name: "Confirmer" }).click();
  await expect(page.getByText("Annulée", { exact: true }).first()).toBeVisible();
  expect(await xpTotal(page)).toBe(0);
});

test("désactiver les haltères adapte le programme", async ({ page }) => {
  await page.goto("/sport/");
  await page.getByRole("button", { name: "Créer mon programme" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Créer le programme" }).click();
  await expect(page.getByText(/Squat gobelet|haltère/i).first()).toBeVisible();
  await page.getByRole("tab", { name: "Mon matériel" }).click();
  await page.getByRole("switch", { name: "Haltères disponible" }).click();
  await expect(page.getByRole("switch", { name: "Haltères disponible" })).toHaveAttribute("aria-checked", "false");
  await attendreEcritures(page);
  await page.getByRole("tab", { name: "Programme" }).click();
  await expect(page.getByText("Programme adapté à ton matériel")).toBeVisible();
  await expect(page.getByText("Squat gobelet", { exact: true })).toHaveCount(0);
  await page.reload();
  await page.getByRole("tab", { name: "Mon matériel" }).click();
  await expect(page.getByRole("switch", { name: "Haltères disponible" })).toHaveAttribute("aria-checked", "false");
});

test("course : +40 XP et l'objectif trail suit", async ({ page }) => {
  await page.goto("/sport/");
  await page.getByRole("tab", { name: "Course & activités" }).click();
  await page.getByRole("button", { name: "Enregistrer une course" }).click();
  const d = page.getByRole("dialog");
  await d.getByLabel("Distance (km)").fill("6");
  await d.getByLabel("Durée (min)").fill("36");
  await expect(d.getByText("6:00 /km")).toBeVisible();
  await d.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByRole("status").filter({ hasText: "+40 XP" })).toBeVisible();
  await attendreEcritures(page);
  await page.goto("/objectifs/");
  await expect(page.getByRole("button", { name: /Réussir un trail de 15 km/ })).toContainText("6 / 15 km");
});

test("Mon Jour montre habitudes, missions et événements, et marche hors ligne", async ({ page, context }) => {
  await page.goto("/habitudes/");
  await page.getByRole("button", { name: /Boire 2 L d'eau/ }).click();
  await expect(page.getByRole("button", { name: "Cocher Boire 2 L d'eau" })).toBeVisible();
  await attendreEcritures(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Mes habitudes · 0\/1/ })).toBeVisible();
  await page.getByRole("button", { name: /Boire 2 L d'eau/ }).click();
  await expect(page.getByRole("heading", { name: /Mes habitudes · 1\/1/ })).toBeVisible();
  await expect(page.getByText("+10 XP", { exact: false }).first()).toBeVisible();
  await attendreEcritures(page);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: /Mes habitudes · 1\/1/ })).toBeVisible();
  await page.goto("/sport/");
  await expect(page.getByRole("heading", { name: "Sport & Physique" })).toBeVisible();
  await context.setOffline(false);
});

test("journal : note libre enregistrée", async ({ page }) => {
  await page.goto("/journal/");
  await page.getByLabel("Nouvelle note").fill("Bonne énergie aujourd'hui.");
  await page.getByRole("button", { name: "Ajouter au journal" }).click();
  await expect(page.getByText("Bonne énergie aujourd'hui.")).toBeVisible();
  await attendreEcritures(page);
  await page.reload();
  await expect(page.getByText("Bonne énergie aujourd'hui.")).toBeVisible();
});
