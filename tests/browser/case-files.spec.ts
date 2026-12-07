import { test, expect } from "@playwright/test";
import { ward, phaseWards, setup, downloadedJson } from "./fixtures";

test("multi-animal case file creates an atomic shared case and keeps individual animal records", async ({
  page,
}) => {
  const calls = await setup(page, "einrichtung", "", [], [], phaseWards);
  await page.goto("/workspace/wards");
  await page.locator(".wb-case-files > summary").click();
  await page.getByRole("button", { name: "Fallakte erstellen" }).click();
  await page.getByLabel("Fallnummer *").fill("F-2026-17");
  await page.getByLabel("Vorgang *").fill("Gemeinsame Sicherstellung");
  await page.getByLabel("Behörde", { exact: true }).fill("Veterinäramt Berlin");
  await page
    .getByRole("group", { name: "Tiere diesem Vorgang zuordnen" })
    .getByLabel("Test-Bartagame")
    .check();
  await page
    .getByRole("group", { name: "Tiere diesem Vorgang zuordnen" })
    .getByLabel("Test-Chamäleon")
    .check();
  await page.getByRole("button", { name: "Fallakte anlegen" }).click();
  await expect.poll(() => calls.some((c) => c.path === "create_case_file")).toBeTruthy();
  expect(calls.find((c) => c.path === "create_case_file")?.body).toMatchObject({
    p_reference: "F-2026-17",
    p_ward_ids: [ward.id, phaseWards[0].id],
  });
  await expect(
    page.getByRole("article").filter({ hasText: "Gemeinsame Sicherstellung" }).getByText("2 Tiere"),
  ).toBeVisible();
});

test("case-file documents include every member and the shared case facts", async ({ page }) => {
  await setup(page, "einrichtung", "", [], [], phaseWards);
  await page.goto("/workspace/wards");
  await page.locator(".wb-case-files > summary").click();
  await page.getByRole("button", { name: "Fallakte erstellen" }).click();
  await page.getByLabel("Fallnummer *").fill("F-DOCS");
  await page.getByLabel("Vorgang *").fill("Gemeinsame Sicherstellung");
  await page
    .getByRole("group", { name: "Tiere diesem Vorgang zuordnen" })
    .getByLabel("Test-Bartagame")
    .check();
  await page
    .getByRole("group", { name: "Tiere diesem Vorgang zuordnen" })
    .getByLabel("Test-Chamäleon")
    .check();
  await page.getByRole("button", { name: "Fallakte anlegen" }).click();
  const article = page
    .getByRole("article")
    .filter({ hasText: "Gemeinsame Sicherstellung" })
    .filter({ hasText: "2 Tiere" });
  await article.getByText("Dokumente für diesen Vorgang").click();
  await expect(article.getByText("2 Tiere im Dokument")).toBeVisible();
  await article.getByLabel("Zusätzliche Angaben").first().fill("Gemeinsame Herkunft noch prüfen");
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("link", { name: "Heute", exact: true }).click();
  await expect(page).toHaveURL(/\/workspace\/wards$/);
  await expect(article.getByLabel("Zusätzliche Angaben").first()).toHaveValue(
    "Gemeinsame Herkunft noch prüfen",
  );
  const { json } = await downloadedJson(page, () =>
    article.getByRole("button", { name: "PDF + Daten erstellen" }).click(),
  );
  expect(json).toMatchObject({
    schema: "exoguard.document/1.0",
    templateId: "tier-stammblatt",
    caseFile: { title: "Gemeinsame Sicherstellung" },
  });
  expect(json.animals).toHaveLength(2);
});
