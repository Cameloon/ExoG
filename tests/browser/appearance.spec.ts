import { test, expect } from "@playwright/test";
import { phaseWards, setup } from "./fixtures";

test("accent picker only lives in the header dropdown and keeps its horizontal bar style", async ({
  page,
}) => {
  await page.goto("/start");
  await expect(page.getByRole("group", { name: "Akzentfarbe wählen" })).toHaveCount(0);
  const trigger = page.getByRole("button", { name: "Akzentfarbe wählen" });
  await trigger.click();
  const group = page.getByRole("group", { name: "Akzentfarbe wählen" });
  await expect(group).toBeVisible();
  const [triggerBox, groupBox] = [await trigger.boundingBox(), await group.boundingBox()];
  expect(triggerBox && groupBox).toBeTruthy();
  expect(
    Math.abs(triggerBox!.x + triggerBox!.width / 2 - (groupBox!.x + groupBox!.width / 2)),
  ).toBeLessThan(2);
  await page.screenshot({ path: "test-results/ux/accent-picker.png" });
  await group.getByRole("button", { name: "Lila" }).click();
  await expect(page.locator("[data-acc]").first()).toHaveAttribute("data-acc", "lila");
  await expect(group).toBeHidden();
  await page.setViewportSize({ width: 375, height: 812 });
  await trigger.click();
  await expect(group).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
  ).toBeTruthy();
  await page.screenshot({ path: "test-results/ux/accent-picker-mobile.png" });
});

test("a skipped theme transition still changes theme without an unhandled error", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await setup(page, "sentinel");
  await page.goto("/care");
  await expect(page.getByRole("heading", { name: "Pflege-Log." })).toBeVisible();
  await page.evaluate(() => {
    const start = document.startViewTransition.bind(document);
    Object.defineProperty(document, "startViewTransition", {
      value: (update: () => void) => {
        const transition = start(update);
        transition.skipTransition();
        return transition;
      },
    });
  });
  await page.getByRole("button", { name: "Zu hellem Design wechseln" }).click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await expect(page.getByRole("button", { name: "Zu dunklem Design wechseln" })).toBeVisible();
  expect(errors).toEqual([]);
});

for (const route of [
  "",
  "/wards",
  "/wards/20000000-0000-0000-0000-000000000001",
  "/care",
  "/housing",
  "/documents",
  "/documents?case=WARD-TEST",
  "/authority",
  "/contacts",
  "/shelters",
  "/account",
  "/placements",
]) {
  test(`native workspace responsive ${route || "home"}`, async ({ page }) => {
    await setup(
      page,
      route === "/authority" ? "sentinel" : "einrichtung",
      "",
      [{ id: "Q-1", type: "Quarantäne", sizeCm: "120 × 60 × 60", status: "frei" }],
      [],
      phaseWards,
    );
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(`/workspace${route}`);
    await expect(page.locator("main h1:visible")).toBeVisible();
    if (route.startsWith("/documents")) {
      await expect(page.getByLabel("Dokumentvorlage", { exact: true })).toBeHidden();
      await page.locator(".legacy-documents > summary").click();
      await expect(page.getByLabel("Dokumentvorlage", { exact: true })).toBeVisible();
    }
    await page.evaluate(() => document.fonts.ready);
    const slug = route.replace(/[^a-z0-9]+/gi, "-") || "home";
    await page.screenshot({ path: `.impeccable/review/native${slug}-desktop.png`, fullPage: true });
    for (const width of [768, 390]) {
      await page.setViewportSize({ width, height: 844 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        `${route} overflow at ${width}`,
      ).toBeTruthy();
    }
    await page.screenshot({ path: `.impeccable/review/native${slug}-mobile.png`, fullPage: true });
  });
}

test("integrated workspace captures light and tablet views after forms settle", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await setup(page, "einrichtung", "", [], [], phaseWards);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/workspace/documents?template=report");
  await expect(page.getByLabel("Empfangende Behörde", { exact: false })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: ".impeccable/review/workbench-report-desktop.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Zu hellem Design wechseln" }).click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await page.screenshot({ path: ".impeccable/review/workbench-light-desktop.png", fullPage: true });
  await page.setViewportSize({ width: 768, height: 1000 });
  await page.screenshot({ path: ".impeccable/review/workbench-tablet.png", fullPage: true });
});

test("workspace reflows at 320 and mobile drawer reaches every action", async ({ page }) => {
  await setup(page, "einrichtung");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/workspace");
  await expect(page.getByRole("heading", { name: "Heute im Tierheim" })).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
  ).toBeTruthy();
  await page.getByRole("button", { name: "Arbeitsbereiche öffnen" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveCSS("overflow-y", "auto");
  await expect(dialog).toHaveCSS("animation-name", "none");
  const signOut = dialog.getByRole("button", { name: "Abmelden", exact: true });
  await signOut.scrollIntoViewIfNeeded();
  const box = await signOut.boundingBox();
  expect(box).toBeTruthy();
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height).toBeLessThanOrEqual(568);
  await signOut.focus();
  await expect(signOut).toBeFocused();
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe(
    "auto",
  );
});

test("regular shelter fields expose their visible labels", async ({ page }) => {
  await setup(page, "einrichtung");
  await page.goto("/shelters");
  await page.getByRole("button", { name: "Bearbeiten", exact: true }).click();
  for (const label of [
    "Name",
    "Bundesland",
    "Landkreis / Kreis",
    "Adresse",
    "Kontakt-E-Mail",
    "Telefon",
    "Breitengrad (optional)",
    "Längengrad (optional)",
    "Beschreibung",
  ]) {
    await expect(page.getByLabel(label, { exact: true })).toBeVisible();
  }
});
