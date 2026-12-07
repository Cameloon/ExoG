import { test, expect } from "@playwright/test";
import { ward, setup, downloadedJson, chooseOption } from "./fixtures";

test("authority sees critical priority and can generate case documents", async ({ page }) => {
  await setup(page, "behoerde");
  await page.goto("/behoerde");
  await page.getByRole("button", { name: "Dokumente", exact: true }).click();
  await expect(page.getByLabel("Ort der Maßnahme")).toBeVisible();
  await page.getByLabel("Ort der Maßnahme").fill("Testort");
  await page.getByLabel("Rechtsgrundlage").fill("Test-Bescheid");
  await page.getByLabel("Sachverhalt / Anlass").fill("Testfund zur Versorgung");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Dokument erstellen (PDF + JSON)", exact: true }).click();
  expect((await download).suggestedFilename()).toMatch(/\.zip$/);
});

test("species and intake flow through save into the suggested documents", async ({ page }) => {
  const calls = await setup(page, "behoerde");
  await page.goto("/wards?new=1");
  await page.getByLabel("Case-Code").fill("FOUND-001");
  await page.getByLabel("Bezeichnung", { exact: false }).fill("Königspython");
  await page.getByLabel("Wiss. Name", { exact: true }).fill("Python regius");
  await expect(page.getByLabel("Schutzstatus (aus Artverzeichnis)")).toHaveValue("II");
  await chooseOption(page.getByLabel("Aufnahmegrund · Verpflichtend"), "Fundtier");
  await page.getByLabel("Vorgeschichte & Verhalten").fill("Auf einem Parkplatz gefunden.");
  await page.getByLabel("Pflegeanforderungen").fill("Tierärztliche Untersuchung geplant");
  await page
    .getByLabel("Platz- & Haltungsanforderungen")
    .fill("Gesicherte Quarantäneunterbringung");
  await page.getByRole("button", { name: "Speichern & Dokumente" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("button", { name: "Fundtier", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByLabel("Fundumstände")).toHaveValue("Auf einem Parkplatz gefunden.");
  expect(
    calls.find((call) => call.path === "ward_listings" && call.method === "POST")?.body,
  ).toMatchObject({
    scientific_name: "Python regius",
    cites_listing: "II",
    intake_type: "found",
    region: "Berlin",
  });
  await page.getByLabel("Fundort", { exact: false }).fill("Testparkplatz");
  await page.getByLabel("Finder:in (Name)").fill("Test Finder");
  const { json } = await downloadedJson(page, () =>
    page.getByRole("button", { name: "Dokument erstellen (PDF + JSON)", exact: true }).click(),
  );
  expect(json.case).toMatchObject({
    id: "FOUND-001",
    species: "Python regius",
    cites: "II",
    intakeType: "found",
    origin: "Fund",
  });
  expect(json.sender.org).toBe("Test Person");
  expect(json.completion).toEqual({ draft: false, missingFields: [] });
});

test("changing species with the same appendix does not lose the automatic CITES value", async ({
  page,
}) => {
  await setup(page, "behoerde");
  await page.goto("/wards?new=1");
  const species = page.getByLabel("Wiss. Name", { exact: true });
  await species.fill("Python regius");
  await expect(page.getByLabel("Schutzstatus (aus Artverzeichnis)")).toHaveValue("II");
  await species.fill("Testudo hermanni");
  await expect(page.getByLabel("Schutzstatus (aus Artverzeichnis)")).toHaveValue("II");
  await species.fill("Unbestimmte Art");
  await expect(page.getByLabel("Schutzstatus (aus Artverzeichnis)")).toHaveValue("");
});

test("incomplete documents identify missing fields and export an explicit draft", async ({
  page,
}) => {
  await setup(page, "behoerde");
  await page.goto("/wards");
  await page.getByRole("button", { name: "Dokumente vorbereiten" }).click();
  await page.getByRole("button", { name: "Dokument erstellen (PDF + JSON)", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Ort der Maßnahme");
  const { json, zip } = await downloadedJson(page, () =>
    page.getByRole("button", { name: "Entwurf herunterladen" }).click(),
  );
  expect(json.completion.draft).toBe(true);
  expect(json.completion.missingFields).toContain("Rechtsgrundlage");
  expect(await zip.file("MANIFEST.txt")!.async("string")).toContain("ENTWURF / unvollständig");
});

test("surrendered animal gets an intake record and mobile document forms fit", async ({ page }) => {
  await setup(page, "einrichtung");
  await page.goto(`/wards?edit=${ward.id}`);
  await chooseOption(page.getByLabel("Aufnahmegrund · Verpflichtend"), "Abgabe durch Halter:in");
  await page.getByRole("button", { name: "Speichern & Dokumente" }).click();
  await page.setViewportSize({ width: 375, height: 812 });
  await expect(
    page.getByRole("button", { name: "Aufnahme / Abgabe", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("Abgebende Person / Stelle").fill("Test Halter");
  await page.getByLabel("Kontakt der abgebenden Stelle").fill("test@example.test");
  const { json } = await downloadedJson(page, () =>
    page.getByRole("button", { name: "Dokument erstellen (PDF + JSON)", exact: true }).click(),
  );
  expect(json.caseRecord.intakeType).toBe("surrendered");
  const dialog = page.getByRole("dialog");
  expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(
    true,
  );
  await dialog.locator("[data-document-scroll]").evaluate((element) => {
    element.scrollTop = 0;
  });
  await dialog.screenshot({ path: "test-results/ux/intake-documents-mobile.png" });
});

test("document drafts survive template changes and a cancelled close", async ({ page }) => {
  await setup(page, "behoerde");
  await page.goto("/wards");
  await page.getByRole("button", { name: "Dokumente vorbereiten" }).click();
  await page.getByLabel("Ort der Maßnahme").fill("Nicht verlieren");
  await page.getByRole("button", { name: "CITES-Übergabe", exact: true }).click();
  await page.getByRole("button", { name: "Sicherstellung", exact: true }).click();
  await expect(page.getByLabel("Ort der Maßnahme")).toHaveValue("Nicht verlieren");
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("button", { name: "Schließen", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByLabel("Ort der Maßnahme")).toHaveValue("Nicht verlieren");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Schließen", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("opening an existing animal preserves its verified CITES classification", async ({ page }) => {
  const calls = await setup(page, "behoerde");
  await page.route("**/rest/v1/cites_species?**", (route) =>
    route.fulfill({
      status: 200,
      headers: { "access-control-allow-origin": "*", "content-type": "application/json" },
      body: JSON.stringify([{ full_name: "Pogona vitticeps", current_listing: "I/II" }]),
    }),
  );
  await page.goto(`/wards?edit=${ward.id}`);
  await expect(
    page.getByText("Artverzeichnis: CITES I/II. Die gespeicherte Angabe bleibt erhalten."),
  ).toBeVisible();
  await expect(page.getByLabel("Schutzstatus (aus Artverzeichnis)")).toHaveValue("II");
  await page.getByRole("button", { name: "Änderungen speichern", exact: true }).click();
  await expect
    .poll(
      () => calls.find((call) => call.path === "ward_listings" && call.method === "PATCH")?.body,
    )
    .toMatchObject({ cites_listing: "II" });
});

test("document registers stay switchable on narrow screens", async ({ page }) => {
  await setup(page, "einrichtung");
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/workspace/documents");
  const tabs = page.getByRole("group", { name: "Dokumentenbereiche" });
  await expect(tabs).toBeVisible();
  await tabs.getByRole("button", { name: "Register", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Bestand und Bewegungen aus den vorhandenen Tierakten" }),
  ).toBeVisible();
});

test("native workspace report exports an explicitly unsent package", async ({ page }) => {
  await setup(page, "einrichtung");
  await page.goto("/workspace/documents?case=WARD-TEST&template=report");
  await page.getByRole("button", { name: "Dokument erstellen (PDF + JSON)", exact: true }).click();
  await expect(page.getByLabel("Empfangende Behörde", { exact: false })).toBeFocused();
  await page.getByLabel("Empfangende Behörde", { exact: false }).fill("Veterinäramt Teststadt");
  await page
    .getByLabel("Zustand / Beobachtungen", { exact: false })
    .fill("Tier aktiv, frisst selbständig.");
  await page.getByLabel("Aktuelle Unterbringung", { exact: false }).fill("Quarantäneanlage Q-1");
  await page
    .getByLabel("Durchgeführte Maßnahmen", { exact: false })
    .fill("Erstaufnahme und tägliche Versorgung dokumentiert.");
  await page
    .getByLabel("Rückfragen / weiterer Klärungsbedarf", { exact: false })
    .fill("Bitte Herkunftsnachweis nachreichen.");
  const { json } = await downloadedJson(page, () =>
    page.getByRole("button", { name: "Dokument erstellen (PDF + JSON)", exact: true }).click(),
  );
  expect(json).toMatchObject({
    schema: "exoguard.authority-report/1.0",
    deliveryStatus: "not_sent",
    recipient: "Veterinäramt Teststadt",
    caseRecord: { id: "WARD-TEST" },
  });
});

test("origin data draft pulls animal species and CITES into an explicitly unverified package", async ({
  page,
}) => {
  await setup(page, "einrichtung");
  await page.goto("/workspace/documents");
  await page.getByRole("button", { name: "Entwurf vorbereiten" }).click();
  await page.getByLabel("Herkunftsstelle / Vorhalter").fill("Vorhalter Test");
  const { json } = await downloadedJson(page, () =>
    page.getByRole("button", { name: "PDF + Daten herunterladen" }).click(),
  );
  expect(json).toMatchObject({
    schema: "exoguard.origin-record/1.0",
    status: "draft",
    caseCode: "WARD-TEST",
    species: "Pogona vitticeps",
    citesListing: "II",
    sourceName: "Vorhalter Test",
    evidenceVerified: false,
  });
});

test("document assessment separates provenance preparation from legal checks", async ({ page }) => {
  await setup(page, "einrichtung");
  await page.goto("/workspace/documents");
  const assessment = page.getByRole("region", { name: "Automatische Dokumentprüfung" });
  await expect(
    assessment.getByText("CITES I–III ist kein EU-Anhang A–D.", { exact: false }),
  ).toBeVisible();
  await expect(
    assessment.getByRole("button", { name: /Artenschutzrechtliche Bestandsanzeige/ }),
  ).toContainText("Prüfen");
  await assessment.getByRole("button", { name: /Herkunftsnachweis \/ Legalitätsnachweis/ }).click();
  await expect(
    page
      .locator("#doc-catalog-editor")
      .getByRole("heading", { name: "Herkunftsnachweis / Legalitätsnachweis" }),
  ).toBeVisible();
  await expect(
    assessment.getByText("EU-Anhang und nationalen Schutzstatus prüfen", { exact: false }).first(),
  ).toBeVisible();
});

test("document catalog archives revisions and derives registers from visible stock", async ({
  page,
}) => {
  await setup(page, "einrichtung");
  await page.goto("/workspace/documents");
  await expect(page.getByRole("heading", { name: "Tierstammblatt / Tierakte" })).toBeVisible();
  await chooseOption(page.getByLabel("Art der Kennzeichnung"), "Transponder (ISO 11784/85)");
  await page.getByLabel("Kennzeichen / Transponder-Nr. / Ring-Nr.").fill("TR-123");
  await page.getByRole("button", { name: "Im Archiv speichern" }).click();
  await expect(page.getByText("Version im Archiv gespeichert.")).toBeVisible();
  await expect(page.getByText("Version 1", { exact: false })).toBeVisible();
  const { json: archived } = await downloadedJson(page, () =>
    page.getByRole("button", { name: "Archiv-PDF" }).click(),
  );
  expect(archived).toMatchObject({ templateId: "tier-stammblatt", values: { markerId: "TR-123" } });
  await page.getByRole("button", { name: "Neue Version", exact: true }).click();
  await page.getByLabel("Zusätzliche Angaben").first().fill("Korrektur nach Prüfung");
  await page.getByRole("button", { name: "Neue Version speichern" }).click();
  await expect(page.getByRole("button", { name: "2 Versionen" })).toBeVisible();
  const { json } = await downloadedJson(page, () =>
    page.getByRole("button", { name: "PDF + Daten erstellen" }).click(),
  );
  expect(json).toMatchObject({
    schema: "exoguard.document/1.0",
    templateId: "tier-stammblatt",
    values: { markerId: "TR-123" },
  });
  await expect(
    page.getByRole("heading", { name: "Bestand und Bewegungen aus den vorhandenen Tierakten" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Register", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Bestand und Bewegungen aus den vorhandenen Tierakten" }),
  ).toBeVisible();
  const { json: register } = await downloadedJson(page, () =>
    page
      .getByRole("article")
      .filter({ hasText: "Aufnahme- und Auslieferungsbuch" })
      .getByRole("button", { name: "Register erstellen" })
      .click(),
  );
  expect(register).toMatchObject({
    schema: "exoguard.document/1.0",
    templateId: "register-artenschutzbuch",
  });
  expect(register.animals[0]).toMatchObject({ caseCode: "WARD-TEST", species: "Pogona vitticeps" });
});
