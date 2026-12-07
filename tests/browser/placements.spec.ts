import { test, expect } from "@playwright/test";
import { ward, phaseWards, transferredWard, setup, chooseOption } from "./fixtures";

test("sentinel browses the adoption place, expresses and withdraws interest", async ({ page }) => {
  const calls = await setup(page, "sentinel", "", [], [], phaseWards);
  await page.goto("/workspace/placements");
  await expect(
    page.getByRole("heading", { name: "Vermittlung & Adoption", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Tiere zur Übernahme", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Test-Bartagame", exact: true }).first(),
  ).toBeVisible();
  await expect(page.getByText("Deine Bekundung: Offen", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Interesse bekunden", exact: true }).click();
  await page
    .getByLabel("Nachricht an die Einrichtung", { exact: false })
    .fill("Terrarium vorhanden, Erfahrung mit Agamen.");
  await page.getByRole("button", { name: "Bekundung senden", exact: true }).click();
  await expect
    .poll(() => calls.some((c) => c.path === "ward_interest" && c.method === "POST"))
    .toBeTruthy();
  expect(calls.find((c) => c.path === "ward_interest" && c.method === "POST")?.body).toMatchObject({
    ward_id: ward.id,
    applicant_id: "user_test",
  });
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Zurückziehen", exact: true }).click();
  await expect
    .poll(() => calls.some((c) => c.path === "ward_interest" && c.method === "PATCH"))
    .toBeTruthy();
  expect(calls.find((c) => c.path === "ward_interest" && c.method === "PATCH")?.body).toMatchObject(
    { status: "withdrawn" },
  );
});

test("shelter confirms an incoming interest and tracks animals in external care", async ({
  page,
}) => {
  const calls = await setup(page, "einrichtung", "", [], [], [transferredWard]);
  await page.goto("/workspace/placements");
  await expect(
    page.getByRole("heading", { name: "Eingehende Bekundungen", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Sentinel Potsdam", { exact: false }).first()).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Tiere in externer Pflege", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: /Test-zugeordnetes Tier/ })).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page
    .locator("article")
    .filter({ hasText: "Sentinel Potsdam" })
    .getByRole("button", { name: "Zuweisen", exact: true })
    .click();
  await expect.poll(() => calls.some((c) => c.path === "match_ward_interest")).toBeTruthy();
});

test("shelter assigns an animal directly to a sentinel from its record", async ({ page }) => {
  const calls = await setup(page, "einrichtung");
  await page.goto(`/workspace/wards/${ward.id}`);
  await page.locator("summary").filter({ hasText: "Vermittlung, Bekundungen" }).click();
  await expect(
    page.getByRole("heading", { name: "Vermittlung & Pflegestelle", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Im eigenen Bestand", { exact: true })).toBeVisible();
  await chooseOption(page.getByLabel("Sentinel zuweisen (optional)", { exact: true }), /Sentinel Potsdam/);
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Tier zuweisen", exact: true }).click();
  await expect
    .poll(() =>
      calls.some(
        (c) =>
          c.path === "ward_listings" &&
          c.method === "PATCH" &&
          (c.body as { owner_id?: string }).owner_id === "other",
      ),
    )
    .toBeTruthy();
});

test("regular applicant reaches the adoption gate instead of animal data", async ({ page }) => {
  await setup(page, "user");
  await page.goto("/workspace/placements");
  await expect(
    page.getByRole("heading", { name: "Freigegebener Zugang erforderlich", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Als Pflegestelle bewerben", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Tiere zur Übernahme" })).toHaveCount(0);
});
