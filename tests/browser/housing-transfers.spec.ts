import { test, expect } from "@playwright/test";
import { ward, setup } from "./fixtures";

test("staff directory exposes nationwide candidates", async ({ page }) => {
  await setup(page, "einrichtung");
  await page.goto("/sentinels");
  await expect(page.getByText("Sentinel Potsdam", { exact: true })).toBeVisible();
});

test("failed enclosure save retains the user's draft", async ({ page }) => {
  await setup(page, "sentinel", "profiles:PATCH");
  await page.goto("/care");
  await page.getByRole("button", { name: "Erste Anlage anlegen" }).click();
  await page.getByLabel("Kürzel").fill("TEST-1");
  await page.getByRole("button", { name: /Anlage speichern|Speichern/ }).click();
  await expect(
    page.getByText("Nicht gespeichert. Deine Eingaben bleiben erhalten. Bitte erneut versuchen."),
  ).toBeVisible();
  await expect(page.getByLabel("Kürzel")).toHaveValue("TEST-1");
});

test("sentinel assigns each ward to an enclosure and dashboard occupancy follows it", async ({
  page,
}) => {
  const calls = await setup(page, "sentinel", "", [
    { id: "T-01", type: "Terrarium-Trocken", sizeCm: "120×60×60", status: "frei" },
  ]);
  await page.goto("/care");
  await expect(page.getByText("0 von 1 Plätzen belegt")).toBeVisible();
  await page.getByRole("combobox", { name: "Terrarium für WARD-TEST · Pflicht" }).click();
  await page.getByRole("option", { name: "T-01 · Terrarium-Trocken" }).click();
  await expect(page.getByText("1 von 1 Plätzen belegt")).toBeVisible();
  await expect(page.getByText("Alle Tiere zugeordnet")).toBeVisible();
  await expect
    .poll(() => calls.find((call) => call.path === "profiles" && call.method === "PATCH")?.body)
    .toMatchObject({ enclosures: [{ id: "T-01", occupiedBy: "WARD-TEST", status: "belegt" }] });
});

test("sentinel can accept or decline an authority's ward assignment request", async ({ page }) => {
  const calls = await setup(
    page,
    "sentinel",
    "",
    [],
    [
      {
        id: "request-accept",
        ward_id: "ward-2",
        authority_id: "gov-1",
        sentinel_id: "user_test",
        message: null,
        status: "open",
        created_at: "2026-11-01T12:00:00Z",
        ward: {
          case_code: "WARD-2",
          common_name: "Test-Kobra",
          region: "Berlin",
          urgency: "critical",
        },
      },
      {
        id: "request-decline",
        ward_id: "ward-3",
        authority_id: "gov-1",
        sentinel_id: "user_test",
        message: "Dringende Unterbringung",
        status: "open",
        created_at: "2026-11-01T13:00:00Z",
        ward: {
          case_code: "WARD-3",
          common_name: "Test-Python",
          region: "Berlin",
          urgency: "urgent",
        },
      },
    ],
  );
  await page.goto("/care");
  await expect(page.getByText("Test-Kobra · WARD-2")).toBeVisible();
  await page.getByRole("button", { name: "Annehmen" }).first().click();
  await expect(page.getByText("Test-Python · WARD-3")).toBeVisible();
  await page.getByRole("button", { name: "Ablehnen" }).first().click();
  await expect(page.getByRole("heading", { name: "Tieranfragen von Behörden" })).toHaveCount(0);
  expect(
    calls
      .filter((call) => call.path === "respond_authority_ward_assignment_request")
      .map((call) => call.body),
  ).toEqual([
    { p_id: "request-accept", p_accept: true },
    { p_id: "request-decline", p_accept: false },
  ]);
});

test("authority triage sends a request instead of transferring the ward immediately", async ({
  page,
}) => {
  const calls = await setup(page, "behoerde");
  await page.goto("/behoerde");
  await page.locator("button").filter({ hasText: "Test-Bartagame" }).first().click();
  const sentinelSelect = page.getByRole("combobox", { name: "Sentinel anfragen" });
  await expect(sentinelSelect.locator('option[value="user_test"]')).toHaveCount(1, {
    timeout: 10_000,
  });
  await expect(sentinelSelect.locator('option[value="other"]')).toHaveCount(0);
  await page.getByRole("combobox", { name: "Suchradius" }).selectOption("50");
  await expect(sentinelSelect.locator('option[value="other"]')).toHaveCount(1);
  await sentinelSelect.selectOption("user_test");
  await page.getByRole("button", { name: "Anfrage senden" }).click();
  await expect
    .poll(
      () =>
        calls.find(
          (call) => call.path === "authority_ward_assignment_requests" && call.method === "POST",
        )?.body,
    )
    .toMatchObject({ ward_id: ward.id, authority_id: "user_test", sentinel_id: "user_test" });
  expect(
    calls.some(
      (call) =>
        call.path === "ward_listings" &&
        call.method === "PATCH" &&
        (call.body as Record<string, unknown>)?.owner_id,
    ),
  ).toBe(false);
});

test("native workspace housing saves assignments and excludes unavailable enclosures", async ({
  page,
}) => {
  const calls = await setup(page, "einrichtung", "", [
    { id: "Q-1", type: "Quarantäne", sizeCm: "120 × 60 × 60", status: "frei" },
    { id: "R-1", type: "Terrarium-Trocken", sizeCm: "100 × 60 × 60", status: "reinigung" },
  ]);
  await page.goto("/workspace/housing");
  await expect(page.getByLabel("Anlage für WARD-TEST").locator("option")).toHaveCount(2);
  await page.getByLabel("Anlage für WARD-TEST").selectOption("Q-1");
  await expect(page.getByText("Alle eigenen Tiere sind zugeordnet.")).toBeVisible();
  expect(calls.find((c) => c.path === "profiles" && c.method === "PATCH")?.body).toMatchObject({
    enclosures: expect.arrayContaining([
      expect.objectContaining({ id: "Q-1", occupiedBy: "WARD-TEST", status: "belegt" }),
    ]),
  });
  await page.getByRole("button", { name: "Anlage anlegen", exact: true }).click();
  await page.getByLabel("Kürzel", { exact: true }).fill("Q-1");
  await page.getByLabel("Maße in cm").fill("100 × 60 × 60");
  await page.getByRole("button", { name: "Anlage speichern", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("eindeutiges Anlagenkürzel");
});
