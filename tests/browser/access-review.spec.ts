import { test, expect } from "@playwright/test";
import { setup, chooseOption } from "./fixtures";

test("admin starts at application review and opens details as a mobile screen", async ({
  page,
}) => {
  await setup(page, "admin");
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Sentinel-Anträge" })).toBeVisible();
  await expect(page.getByLabel("Rolle")).toBeHidden();
  await page.getByText(/Einrichtungen, Adressen & Rollen/).click();
  await expect(page.getByLabel("Rolle")).toBeVisible();
  await page.getByText(/Einrichtungen, Adressen & Rollen/).click();
  const application = page.getByRole("button", { name: /Test Person/ }).first();
  await application.click();
  await expect(page.getByRole("heading", { name: "Test Person", level: 2 })).toBeVisible();
  await expect(page.getByRole("button", { name: "Alle Bewerbungen" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Alle Bewerbungen" })).toBeFocused();
  await expect(application).toBeHidden();
  await page.screenshot({ path: "test-results/ux/admin-detail-mobile.png", fullPage: true });
  await page.getByRole("button", { name: "Alle Bewerbungen" }).click();
  await expect(application).toBeVisible();
  await expect(application).toBeFocused();
});

test("pending applicant sees a status instead of another wizard", async ({ page }) => {
  await setup(page, "user");
  await page.goto("/sentinel/apply");
  await expect(page).toHaveURL(/dashboard/);
  await expect(page.getByText("Eingegangen", { exact: true })).toBeVisible();
});

test("admin explicitly selects expert qualification when reviewing", async ({ page }) => {
  const calls = await setup(page, "admin");
  await page.goto("/admin");
  await page.getByText("Test Person", { exact: true }).first().click();
  await expect(page.getByLabel("Freigegebene Qualifikationsstufe")).toHaveText(/^S4/);
  await chooseOption(page.getByLabel("Freigegebene Qualifikationsstufe"), /^S3/);
  page.on("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: /Freigeben|Genehmigen|Approve/i }).click();
  await expect
    .poll(() => calls.find((c) => c.path === "review_sentinel_application")?.body)
    .toMatchObject({ p_tier: "S3", p_status: "approved" });
});

test("a sentinel with approved shelter access keeps both workspaces", async ({ page }) => {
  await setup(page, "dual");
  await page.goto("/shelters");
  await expect(page.getByRole("heading", { name: "Test-Einrichtung", level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Menü öffnen" }).click();
  const nav = page.getByRole("navigation", { name: "Mobile Navigation" });
  await expect(nav.getByRole("link", { name: "Meine Einrichtung", exact: true })).toBeVisible();
  await nav.getByRole("link", { name: "Übersicht", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Pflege-Log." })).toBeVisible();
});

test("S4 expert can find identification requests and submit a vote", async ({ page }) => {
  const calls = await setup(page, "sentinel");
  await page.goto("/care");
  await page.getByRole("button", { name: "Bestimmungshilfe", exact: true }).click();
  await expect(page.getByText("Unbekannte Agame", { exact: true })).toBeVisible();
  await page.getByLabel("Wiss. Name", { exact: true }).fill("Pogona vitticeps");
  await chooseOption(page.getByLabel("Sicherheit des Gutachtens"), "Sicherheit: hoch");
  await page.getByRole("button", { name: "Gutachten abgeben" }).click();
  await expect
    .poll(() => calls.find((c) => c.path === "identification_votes" && c.method === "POST")?.body)
    .toMatchObject({
      request_id: "request-1",
      species: "Pogona vitticeps",
      confidence: "hoch",
      expert_id: "user_test",
    });
});

test("Google sign-in keeps the requested page and has a callback route", async ({ page }) => {
  await setup(page, "anonymous");
  await page.goto("/wards?search=WARD-TEST");
  await expect(page).toHaveURL(/auth/);
  await page.getByRole("button", { name: "Mit Google anmelden" }).click();
  await expect
    .poll(() =>
      page.evaluate(() => JSON.parse(localStorage.getItem("test-oauth-request") ?? "null")),
    )
    .toMatchObject({
      redirectUrl: "/sso-callback",
      redirectUrlComplete: "/wards?search=WARD-TEST",
    });
  await page.goto("/sso-callback");
  await expect(page.getByTestId("clerk-callback")).toBeAttached();
});

test("Google sign-in failure is visible and allows another attempt", async ({ page }) => {
  await setup(page, "anonymous");
  await page.addInitScript(() => localStorage.setItem("test-oauth-fail", "true"));
  await page.goto("/auth");
  const google = page.getByRole("button", { name: "Mit Google anmelden" });
  await google.click();
  await expect(page.getByText("Google-Anmeldung nicht möglich", { exact: true })).toBeVisible();
  await expect(google).toBeEnabled();
});

test("native workspace retry and unauthorized roles preserve honest states", async ({ page }) => {
  await setup(page, "einrichtung", "duties");
  await page.goto("/workspace");
  await expect(page.getByText(/Die Verbindung dauert länger als gewöhnlich/)).toBeVisible({
    timeout: 7000,
  });
  await expect(page.getByText("Arbeitsplatz nicht verfügbar", { exact: true })).toBeVisible({
    timeout: 15000,
  });
  await expect(page.getByRole("button", { name: /erneut|versuchen/i })).toBeVisible();
  await page.addInitScript(() => localStorage.setItem("test-role", "user"));
  await page.reload();
  await expect(page.getByRole("heading", { name: "Dein Zugang" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Unterbringung", exact: true })).toHaveCount(0);
});

test("admin application outage is not presented as an empty queue", async ({ page }) => {
  await setup(page, "admin", "sentinel_applications");
  await page.goto("/admin");
  await expect(page.getByText("Sentinel-Bewerbungen nicht verfügbar", { exact: true })).toBeVisible(
    { timeout: 15000 },
  );
  await expect(page.getByRole("button", { name: "Erneut versuchen" }).first()).toBeVisible();
  await expect(page.getByText("Keine Bewerbungen.", { exact: true })).toHaveCount(0);
});
