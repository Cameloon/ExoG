import { test, expect } from "@playwright/test";
import { setup, ward, transferredWard, phaseWards } from "./fixtures";

for (const role of ["sentinel", "einrichtung", "behoerde", "admin", "user"]) {
  test(`${role}: navigation and direct intake respect role boundaries`, async ({ page }) => {
    const calls = await setup(page, role);
    await page.goto("/workspace");
    const nav = page.getByRole("navigation", { name: "Arbeitsbereiche" });
    await expect(nav.getByRole("link", { name: "Vermittlung & Übernahme" })).toHaveCount(["sentinel", "einrichtung"].includes(role) ? 1 : 0);
    await page.goto("/workspace/wards/manage?new=1");
    if (["admin", "behoerde", "einrichtung"].includes(role)) {
      await expect(page.getByRole("button", { name: "Tier aufnehmen & Akte öffnen" })).toBeVisible();
    } else {
      await expect(page.getByRole("alert")).toContainText("Aufnahme nicht verfügbar");
      await expect(page.locator("form")).toHaveCount(0);
    }
    expect(calls.filter(call => call.path === "ward_listings" && call.method === "POST")).toEqual([]);
  });
}

test("authority can review external care but cannot request its transfer", async ({ page }) => {
  await setup(page, "behoerde", "", [], [], [transferredWard]);
  await page.goto(`/workspace/authority?ward=${transferredWard.id}`);
  await expect(page.getByRole("heading", { name: transferredWard.common_name })).toBeVisible();
  await expect(page.getByRole("button", { name: "Aufnahme anfragen" })).toHaveCount(0);
  await page.goto(`/workspace/authority?ward=${ward.id}`);
  await expect(page.getByRole("button", { name: "Aufnahme anfragen" })).toBeVisible();
});

test("shelter manages transferred records without entering another custodian's care", async ({ page }) => {
  await setup(page, "einrichtung", "", [], [], [transferredWard]);
  await page.goto(`/workspace/wards/${transferredWard.id}`);
  await expect(page.getByRole("button", { name: "Tierdaten bearbeiten", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Pflege erfassen" })).toHaveCount(0);
  await expect(page.getByRole("group", { name: "Nachweise zur Tierakte" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Pflegeeintrag speichern" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Exportieren", exact: true })).toHaveCount(0);
});

test("focused records retain calendar, keyboard disclosures and responsive layouts", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await setup(page, "einrichtung", "", [], [], phaseWards);
  await page.goto("/workspace/wards");
  await expect(page.getByRole("heading", { name: ward.common_name, exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Pflegeeintrag speichern" })).toBeHidden();
  const evidence = page.getByRole("group", { name: "Nachweise zur Tierakte" });
  await evidence.getByRole("button", { name: "Beweiskette" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Erfasster Fall: WARD-TEST")).toBeVisible();
  await evidence.getByRole("button", { name: "Pflege-Log" }).click();
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ animations: "disabled", path: `.impeccable/review/simplified-record-${width}.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.locator(".workspace-sidebar .workspace-mini")).toBeVisible();
  await page.getByRole("button", { name: "Zu hellem Design wechseln" }).click();
  await page.screenshot({ animations: "disabled", path: ".impeccable/review/simplified-record-light.png", fullPage: true });
  await page.getByRole("link", { name: "Pflege & Medizin" }).click();
  await expect(page).toHaveURL(/\/workspace\/care$/);
  await expect(page.getByRole("button", { name: "Pflegeeintrag speichern" })).toBeVisible();
  await page.screenshot({ animations: "disabled", path: ".impeccable/review/simplified-care.png", fullPage: true });
  await page.goto("/workspace");
  await expect(page.getByRole("heading", { name: "Aufgaben & Termine" })).toBeVisible();
  await page.screenshot({ animations: "disabled", path: ".impeccable/review/simplified-today.png", fullPage: true });
  await page.goto("/workspace/contacts");
  await expect(page.getByRole("region", { name: "Aufgabenliste" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Tier aufnehmen", exact: true })).toHaveCount(0);
});
