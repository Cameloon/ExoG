import { test, expect } from "@playwright/test";
import { setup } from "./fixtures";

for (const [role, path, title] of [
  ["sentinel", "/care", "Pflege-Log."],
  ["einrichtung", "/shelters", "Test-Einrichtung"],
  ["behoerde", "/behoerde", /Dashboard|Berlin/],
  ["admin", "/admin", /Review|Admin|Bewerbungen/],
  ["user", "/dashboard", /Willkommen/],
] as const) {
  test(`${role}: dashboard, navigation and mobile reflow`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await setup(page, role);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path);
    await expect(page.locator("h1")).toContainText(title);
    if (role === "einrichtung") {
      await expect(page.getByRole("button", { name: "Übersicht (Alternative)" })).toBeVisible();
      await page.getByRole("button", { name: "Übersicht (Alternative)" }).click();
      await expect(page.getByRole("heading", { name: "Was steht an?" })).toBeVisible();
      await page.getByRole("button", { name: "Profil", exact: true }).click();
    }
    await expect(page.getByRole("button", { name: "Menü öffnen" })).toBeVisible();
    await page.getByRole("button", { name: "Menü öffnen" }).click();
    await expect(
      page
        .getByRole("navigation", { name: "Mobile Navigation" })
        .getByRole("link", { name: "Konto" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    await page.setViewportSize({ width: 375, height: 812 });
    const overflow = await page.evaluate(() =>
      [...document.querySelectorAll("main *")]
        .filter((el) => el.getBoundingClientRect().right > innerWidth + 1)
        .slice(0, 12)
        .map((el) => ({
          tag: el.tagName,
          class: el.className,
          right: el.getBoundingClientRect().right,
        })),
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      JSON.stringify(overflow),
    ).toBeTruthy();
    await page.screenshot({ path: `test-results/ux/${role}-mobile.png`, fullPage: true });
    for (const width of [768, 1024]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        `${role} overflows at ${width}px`,
      ).toBeTruthy();
    }
    if (role === "sentinel") {
      await page.goto("/workspace");
      await expect(page).toHaveURL("/workspace");
      await expect(
        page.getByRole("heading", { name: "Heute in der Pflege", level: 1 }),
      ).toBeVisible();
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.screenshot({ path: ".impeccable/review/desktop.png", fullPage: true });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.screenshot({ path: ".impeccable/review/mobile.png", fullPage: true });
      await page.goto(path);
    }
    await page.setViewportSize({ width: 1536, height: 1000 });
    await expect(
      page.getByRole("navigation", { name: "Hauptnavigation", exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Zu hellem Design wechseln" }).click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    await page.screenshot({ path: `test-results/ux/${role}-desktop-light.png`, fullPage: true });
    expect(errors).toEqual([]);
  });
}

test("authority triage uses a mobile list-detail flow", async ({ page }) => {
  await setup(page, "behoerde");
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/behoerde");
  const wardRow = page.getByRole("button").filter({ hasText: "Test-Bartagame" }).first();
  await wardRow.click();
  await expect(page.getByRole("button", { name: "Alle Wards" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Alle Wards" })).toBeFocused();
  await expect(wardRow).toBeHidden();
  await page.screenshot({ path: "test-results/ux/behoerde-detail-mobile.png", fullPage: true });
  await page.getByRole("button", { name: "Alle Wards" }).click();
  await expect(wardRow).toBeVisible();
  await expect(wardRow).toBeFocused();
});

test("approved animal workspace opens directly on its inventory", async ({ page }) => {
  await setup(page, "sentinel");
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/wards");
  await expect(page.getByRole("heading", { name: "Tiere", level: 1 })).toBeVisible();
  await expect(page.getByText("Dies ist kein Marktplatz", { exact: false })).toHaveCount(0);
  await expect(page.getByRole("searchbox", { name: "Wards durchsuchen" })).toBeVisible();
  await page.screenshot({ path: "test-results/ux/wards-workspace-mobile.png", fullPage: true });
});

test("government can manage animals; details trap keyboard focus", async ({ page }) => {
  await setup(page, "behoerde");
  await page.goto("/wards");
  await expect(page.getByRole("button", { name: "Ward einstellen" })).toBeVisible();
  await page.getByRole("heading", { name: "Test-Bartagame" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  for (let i = 0; i < 15; i++) await page.keyboard.press("Tab");
  expect(
    await page.getByRole("dialog").evaluate((dialog) => dialog.contains(document.activeElement)),
  ).toBe(true);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("workspace command menu opens workflows with search and keyboard", async ({ page }) => {
  await setup(page, "einrichtung");
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Suchen & Springen" }).click();
  const dialog = page.getByRole("dialog", { name: "Bereiche und Funktionen" });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Funktionen suchen").fill("Vermittlung");
  await expect(dialog.getByRole("button", { name: /Vermittlung & Übernahme/ })).toHaveCount(1);
  await dialog.getByLabel("Funktionen suchen").press("Enter");
  await expect(page).toHaveURL("/workspace/placements");
  await expect(dialog).toHaveCount(0);
  for (let attempt = 0; attempt < 3; attempt++) {
    await page.keyboard.press("Control+k");
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  }
});

test("workspace navigation marks the current account and admin area", async ({ page }) => {
  await setup(page, "admin");
  await page.goto("/workspace");
  const nav = page.getByRole("navigation", { name: "Arbeitsbereiche" });
  await expect(
    nav.getByRole("link", { name: "Prüfung & Freigaben", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(
    nav.getByRole("link", { name: "Prüfung & Freigaben", exact: true }),
  ).toHaveCSS("box-shadow", /inset/);
  await expect(nav.getByRole("link", { name: "Heute", exact: true })).toHaveCount(0);
  await page.goto("/workspace/account");
  await expect(
    nav.getByRole("link", { name: "Konto & Einstellungen", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(
    nav.getByRole("link", { name: "Verwaltung & Berichte", exact: true }),
  ).not.toHaveAttribute("aria-current", "page");
});

test("contacts keeps one network workspace with a view switch", async ({ page }) => {
  await setup(page, "einrichtung");
  await page.setViewportSize({ width: 768, height: 900 });
  await page.goto("/workspace/contacts");
  await expect(page.getByRole("group", { name: "Kontaktansicht" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Tier zuweisen", level: 2 })).toHaveCount(1);
  await page.getByRole("button", { name: "Pflegestellen", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Pflegestellen", level: 2 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Tier zuweisen", level: 2 })).toHaveCount(1);
  await expect(page.getByRole("heading", { name: "Einrichtungen", level: 1 })).toHaveCount(0);
});

test("opening the mobile drawer does not open a calendar preview", async ({ page }) => {
  await setup(page, "einrichtung");
  await page.setViewportSize({ width: 800, height: 700 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Arbeitsbereiche öffnen" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(page.locator(".workspace-calendar-preview")).toHaveCount(0);
  await expect(dialog.locator(".workspace-nav-link").first()).toBeFocused();
  const day = dialog.locator(".workspace-mini-day:not(.is-empty)").first();
  await day.scrollIntoViewIfNeeded();
  await day.click();
  await expect(page.locator(".workspace-calendar-preview")).toHaveCount(1);
  await day.click();
  await expect(page.locator(".workspace-calendar-preview")).toHaveCount(0);
});

test("workspace route changes move focus to the new main view", async ({ page }) => {
  await setup(page, "einrichtung");
  await page.goto("/workspace");
  await page.getByRole("link", { name: "Tiere & Fälle", exact: true }).click();
  await expect(page).toHaveURL("/workspace/wards");
  await expect(page.locator("main#main")).toBeFocused();
});
