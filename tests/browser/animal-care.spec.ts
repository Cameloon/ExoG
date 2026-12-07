import { test, expect } from "@playwright/test";
import { ward, phaseWards, setup, chooseOption } from "./fixtures";

test("advanced animal changes refresh the native record and document recommendations", async ({
  page,
}) => {
  const calls = await setup(page, "einrichtung");
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/workspace/documents");
  const assessment = page.getByRole("region", { name: "Automatische Dokumentprüfung" });
  await expect(assessment).toBeVisible();
  await expect(
    assessment.getByRole("button", { name: /Quarantäne- und Beobachtungsblatt/ }),
  ).toHaveCount(0);
  await expect(
    assessment.getByRole("button", { name: /Abgabe-, Rückgabe- oder Vermittlungsakte/ }),
  ).toHaveCount(0);

  await page.getByRole("link", { name: "Tiere & Fälle", exact: true }).click();
  const status = page.locator(".wb-case-status");
  await expect(status).toContainText("Verfügbar");
  await expect(status).toContainText("Quarantäne ungeklärt");
  await page.getByRole("link", { name: "Weitere Tiere & Spezialverwaltung" }).click();
  await expect(page).toHaveURL(/\/workspace\/wards\/advanced$/);

  await chooseOption(page.getByLabel("Ward-Status ändern"), "Vermittelt");
  await expect(page.getByLabel("Ward-Status ändern")).toHaveText(/Vermittelt/);
  await expect
    .poll(() =>
      calls.some(
        (call) =>
          call.path === "ward_listings" &&
          call.method === "PATCH" &&
          (call.body as { status?: string }).status === "placed",
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Test-Bartagame bearbeiten", exact: true }).click();
  await chooseOption(page.getByLabel("Quarantäne-Status", { exact: true }), "In Quarantäne");
  await page.getByRole("button", { name: "Änderungen speichern", exact: true }).click();
  await expect(page.getByLabel("Quarantäne-Status", { exact: true })).toHaveCount(0);
  await expect
    .poll(
      () =>
        calls.filter((call) => call.path === "ward_listings" && call.method === "PATCH").at(-1)
          ?.body,
    )
    .toMatchObject({ quarantine_status: "in_quarantine" });

  await page.getByRole("link", { name: "Tiere & Fälle", exact: true }).click();
  await expect(status).toContainText("Platziert");
  await expect(status).toContainText("In Quarantäne");
  await expect(status).not.toContainText("Quarantäne ungeklärt");

  await page.getByRole("link", { name: "Verwaltung & Berichte", exact: true }).click();
  await expect(
    assessment.getByRole("button", { name: /Quarantäne- und Beobachtungsblatt/ }),
  ).toBeVisible();
  await expect(
    assessment.getByRole("button", { name: /Abgabe-, Rückgabe- oder Vermittlungsakte/ }),
  ).toBeVisible();
  await expect(
    assessment.getByRole("button", { name: /Abgangsmeldung geschütztes Tier/ }),
  ).toBeVisible();
});

test("care outage never shows demo profile and offers retry", async ({ page }) => {
  await setup(page, "sentinel", "ward_listings");
  await page.goto("/care");
  await expect(page.getByRole("alert")).toContainText("Pflegebereich nicht verfügbar", {
    timeout: 15_000,
  });
  await expect(page.getByRole("button", { name: "Erneut versuchen" })).toBeVisible();
  await expect(page.getByText("Dr. K. Hoffmann")).toHaveCount(0);
});

test("animal search reaches the server instead of filtering only the loaded page", async ({
  page,
}) => {
  const calls = await setup(page, "behoerde");
  const searches: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname.endsWith("/ward_listings") && url.searchParams.has("or"))
      searches.push(url.searchParams.get("or")!);
  });
  await page.goto("/wards");
  await page.getByRole("searchbox", { name: "Wards durchsuchen" }).fill("Schildkröte");
  await expect.poll(() => searches.some((query) => query.includes("Schildkröte"))).toBe(true);
  expect(calls.some((c) => c.path === "ward_listings")).toBe(true);
});

test("sentinel can edit an owned animal without staff-only assignment controls", async ({
  page,
}) => {
  const calls = await setup(page, "sentinel");
  await page.goto("/wards");
  await page.getByRole("button", { name: /bearbeiten/i }).click();
  await expect(page.getByLabel("Bezeichnung", { exact: false })).toHaveValue("Test-Bartagame");
  await expect(page.getByLabel("Sentinel suchen")).toHaveCount(0);
  await page.getByLabel("Bezeichnung", { exact: false }).fill("Aktualisierte Bartagame");
  await page.getByRole("button", { name: "Änderungen speichern", exact: true }).click();
  await expect
    .poll(() => calls.find((c) => c.path === "ward_listings" && c.method === "PATCH")?.body)
    .toMatchObject({ common_name: "Aktualisierte Bartagame", owner_id: "user_test" });
});

test("Dashboard-fixes photo upload cleans up files after a failed save", async ({ page }) => {
  const calls = await setup(page, "sentinel", "ward_listings:PATCH");
  await page.goto("/care");
  await page.getByRole("button", { name: "Pflege & Dokumente" }).click();
  await page.getByLabel("Tierfotos hinzufügen").setInputFiles({
    name: "tier.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=",
      "base64",
    ),
  });
  await expect(page.getByText("Foto-Upload fehlgeschlagen", { exact: true })).toBeVisible();
  await expect
    .poll(() => calls.some((call) => call.path === "ward-images" && call.method === "DELETE"))
    .toBe(true);
});

test("Dashboard-fixes photos can be added and removed in the care workspace", async ({ page }) => {
  const calls = await setup(page, "sentinel");
  await page.goto("/care");
  await page.getByRole("button", { name: "Pflege & Dokumente" }).click();
  await page.getByLabel("Tierfotos hinzufügen").setInputFiles({
    name: "tier.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=",
      "base64",
    ),
  });
  await expect(page.getByRole("img", { name: "Ward-Foto" })).toBeVisible();
  expect(calls.some((call) => call.path === "ward_listings" && call.method === "PATCH")).toBe(true);
  page.on("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Foto entfernen" }).click();
  await expect(page.getByRole("img", { name: "Ward-Foto" })).toHaveCount(0);
  expect(
    calls.filter((call) => call.path === "ward_listings" && call.method === "PATCH").at(-1)?.body,
  ).toMatchObject({ images: [] });
});

test("native workspace connects daily work, inventory, animal record and care", async ({
  page,
}) => {
  const calls = await setup(page, "einrichtung", "", [], [], phaseWards);
  await page.route("**/rpc/append_care_log", async (route) => {
    const data = route.request().postDataJSON();
    calls.push({ path: "append_care_log", method: "POST", body: data });
    await route.fulfill({
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify([
        {
          id: "new-log",
          created_at: new Date().toISOString(),
          type: data.p_type,
          note: data.p_note,
          rationale: data.p_rationale,
          metrics: data.p_metrics,
          author_name: "Test Person",
          hash: "test-hash",
        },
      ]),
    });
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/workspace");
  await expect(page.getByRole("heading", { name: "Heute im Tierheim" })).toBeVisible();
  await page.screenshot({ path: ".impeccable/review/native-today-desktop.png", fullPage: true });
  await page.getByRole("link", { name: "Tiere & Fälle", exact: true }).click();
  await page.getByLabel("Arbeitsplatz durchsuchen", { exact: true }).fill("Bartagame");
  await expect(page.locator(".wb-animal")).toHaveCount(1);
  await page.locator(".wb-animal").click();
  await expect(page.getByRole("heading", { name: /Offene Prüfungen/ })).toBeVisible();
  await expect(page.getByText("Quarantänestatus dokumentieren", { exact: true })).toBeVisible();
  await page.screenshot({ path: ".impeccable/review/native-record-desktop.png", fullPage: true });
  await page.getByRole("link", { name: "Pflege & Medizin" }).click();
  const recordUrl = page.url();
  await page.getByRole("button", { name: "Fütterung", exact: true }).click();
  await page.getByLabel("Futterart").fill("Heuschrecken");
  await page.getByLabel("Menge (g)").fill("12");
  await page.getByLabel("Beobachtung / Notiz").fill("Futter angeboten und angenommen.");
  await page
    .getByLabel("Details & Begründung")
    .fill("Futter Heuschrecken angenommen, letzte Fütterung vor drei Tagen.");
  await page.getByRole("button", { name: "Pflegeeintrag speichern" }).click();
  expect(page.url()).toBe(recordUrl);
  await expect(page.getByLabel("Beobachtung / Notiz")).toHaveValue("");
  expect(calls.find((c) => c.path === "append_care_log")?.body).toMatchObject({
    p_ward_id: ward.id,
    p_type: "Fütterung",
    p_metrics: { feedItem: "Heuschrecken", feedAmountG: 12 },
  });
  await page.getByRole("button", { name: "Klima", exact: true }).click();
  await page.getByLabel("Temperatur (°C)").fill("28");
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("link", { name: "Tiere & Fälle", exact: true }).click();
  await expect(page.getByLabel("Temperatur (°C)")).toHaveValue("28");
  await page.screenshot({ path: ".impeccable/review/native-care-desktop.png", fullPage: true });
});

test("native workspace intake persists a complete animal and opens its record", async ({
  page,
}) => {
  const calls = await setup(page, "einrichtung");
  await page.goto("/workspace/wards/manage?new=1");
  await expect(page.getByRole("heading", { name: "Tier aufnehmen", exact: true })).toBeVisible();
  await page.getByLabel("Fallnummer", { exact: false }).fill("WARD-NEW");
  await page.getByLabel("Bezeichnung", { exact: false }).fill("Neue Bartagame");
  await chooseOption(page.getByLabel("Aufnahmegrund", { exact: false }), /Abgabe durch Halter:in/);
  await page
    .getByLabel("Vorgeschichte & Verhalten", { exact: false })
    .fill("Abgabe wegen Umzug, frisst regelmäßig.");
  await page
    .getByLabel("Pflegeanforderungen", { exact: false })
    .fill("Fütterung und Klimakontrolle dokumentieren.");
  await page
    .getByLabel("Haltungsanforderungen", { exact: false })
    .fill("Ausreichend großes Terrarium mit Temperaturzonen.");
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
  ).toBeTruthy();
  await page.screenshot({ path: ".impeccable/review/native-intake-mobile.png", fullPage: true });
  await page.getByRole("button", { name: "Tier aufnehmen & Akte öffnen" }).click();
  await expect(page.getByRole("heading", { name: "Neue Bartagame", exact: true })).toBeVisible();
  expect(calls.find((c) => c.path === "ward_listings" && c.method === "POST")?.body).toMatchObject({
    case_code: "WARD-NEW",
    intake_type: "surrendered",
    owner_id: "user_test",
    shelter_id: "shelter-1",
  });
});

test("integrated workspace keeps edits, tasks and document drafts in the animal context", async ({
  page,
}) => {
  const calls = await setup(page, "einrichtung", "", [], [], phaseWards);
  await page.goto("/workspace/wards");
  await page.getByRole("button", { name: "Tierdaten bearbeiten", exact: true }).click();
  await page.getByLabel("Bezeichnung", { exact: false }).fill("Bartagame aktualisiert");
  await page.getByRole("button", { name: "Änderungen speichern", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Bartagame aktualisiert", exact: true }),
  ).toBeVisible();
  expect(new URL(page.url()).pathname).toBe("/workspace/wards");
  expect(calls.some((c) => c.path === "ward_listings" && c.method === "PATCH")).toBeTruthy();
  await expect(page.getByRole("group", { name: "Nachweise zur Tierakte" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Pflegeeintrag speichern" })).toHaveCount(0);
  await page.getByRole("link", { name: "Pflege & Medizin" }).click();
  const tasks = page.getByRole("region", { name: "Aufgaben für dieses Tier" });
  await tasks.getByRole("button", { name: "Aufgabe", exact: true }).click();
  await expect(tasks.getByLabel("Tier", { exact: true })).toContainText("Bartagame");
  await tasks.getByLabel("Aufgabe *", { exact: true }).fill("Befund nachfordern");
  await chooseOption(tasks.getByRole("combobox", { name: /Kategorie/ }), "Medizin");
  await tasks.getByRole("button", { name: "Aufgabe speichern", exact: true }).click();
  await page.getByRole("link", { name: "Tierakte öffnen" }).click();
  await page.getByRole("group", { name: "Nachweise zur Tierakte" }).getByRole("button", { name: "Dokumente" }).click();
  await page.getByRole("button", { name: "Dokumente", exact: true }).last().click();
  await expect(page.getByRole("dialog", { name: /Dokumente/ })).toBeVisible();
  await expect(page.getByRole("dialog", { name: /Dokumente/ })).toContainText("noch keine Dokumente archiviert");
  await page.getByRole("button", { name: "Schließen" }).click();
  await page.getByRole("link", { name: "Verwaltung & Berichte" }).click();
  await page.locator(".legacy-documents > summary").click();
  await chooseOption(page.getByLabel("Dokumentvorlage", { exact: true }), /Behörden-Statusbericht/);
  await page.getByLabel("Empfangende Behörde", { exact: false }).fill("Amt Test");
  await chooseOption(page.getByLabel("Dokumentvorlage", { exact: true }), /Aufnahme \/ Abgabe/);
  await chooseOption(page.getByLabel("Dokumentvorlage", { exact: true }), /Behörden-Statusbericht/);
  await expect(page.getByLabel("Empfangende Behörde", { exact: false })).toHaveValue("Amt Test");
  await page.locator(".legacy-documents > summary").click();
  page.once("dialog", (d) => d.dismiss());
  await chooseOption(page.getByLabel("Tier für Dokumente"), /WARD-REVIEW/);
  await expect(page.getByLabel("Tier für Dokumente")).toContainText("WARD-TEST");
});

test("animal documents open their archived content inside the record", async ({ page }) => {
  await setup(page, "einrichtung");
  await page.route("**/document_archive?*", route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify([{
      id: "doc-record", root_id: "root-record", owner_id: "user_test", template_id: "tier-stammblatt",
      title: "Stammblatt Bartagame", scope: "animal", status: "draft", version: 1,
      ward_id: ward.id, case_file_id: null, animal_ids: [ward.id], reference: "WARD-TEST",
      recipient: null, legal_basis: null, supersedes_id: null, created_at: "2026-11-19T12:00:00Z",
      data: { values: { localId: "WARD-TEST", notes: "Kontrolle dokumentiert" } },
    }]),
  }));
  await page.goto("/workspace/wards");
  await page.getByRole("group", { name: "Nachweise zur Tierakte" }).getByRole("button", { name: "Dokumente" }).click();
  await page.getByRole("button", { name: "Dokumente", exact: true }).last().click();
  const dialog = page.getByRole("dialog", { name: /Dokumente/ });
  await expect(dialog).toContainText("Stammblatt Bartagame");
  await expect(dialog).toContainText("Lokale Tier-ID / Behörden-ID");
  await expect(dialog).toContainText("Kontrolle dokumentiert");
  await expect(page).toHaveURL(/\/workspace\/wards$/);
});
