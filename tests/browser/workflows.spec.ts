import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import JSZip from "jszip";

const ward = { id: "20000000-0000-0000-0000-000000000001", owner_id: "user_test", shelter_id: "shelter-1", case_code: "WARD-TEST", common_name: "Test-Bartagame", scientific_name: "Pogona vitticeps", cites_listing: "II", intake_type: "confiscated", origin_context: "", age_estimate: "3 Jahre", sex: "unbekannt", size_estimate: "", region: "Berlin", status: "available", urgency: "critical", images: [], background: "Testtier in Pflege", care_requirements: "Wärme", space_requirements: "Terrarium", placement_type: "pflegestelle", legal_custody: true, quarantine_status: "unknown", quarantine_until: null, lab_report_path: null, created_at: "2026-11-01T12:00:00Z" };
const app = { id: "app-1", case_id: "ST-TEST", user_id: "user_test", full_name: "Test Person", email: "test@example.test", region: "Berlin", status: "approved", kyc_status: "verified", tier: "S4", capacity: JSON.stringify({ desert: 2 }), experience_years: 3, species_focus: "Agamen", motivation: "Pflege", pledge_data: {}, created_at: "2026-11-01T12:00:00Z" };
const shelter = { id: "shelter-1", owner_id: "user_test", name: "Test-Einrichtung", kind: "shelter", region: "Berlin", lat: 52.52, lng: 13.405, created_at: "2026-11-01T12:00:00Z" };
const phaseWards = [
  { ...ward, id: "20000000-0000-0000-0000-000000000002", case_code: "WARD-REVIEW", common_name: "Test-Chamäleon", status: "under_review", urgency: "high" },
  { ...ward, id: "20000000-0000-0000-0000-000000000003", case_code: "WARD-PLACED", common_name: "Test-Leguan", status: "placed", urgency: "standard" },
  { ...ward, id: "20000000-0000-0000-0000-000000000004", case_code: "WARD-CLOSED", common_name: "Test-Agame", status: "withdrawn", urgency: "standard" },
];
const transferredWard = {
  ...ward,
  id: "20000000-0000-0000-0000-000000000005",
  owner_id: "sentinel_other",
  case_code: "WARD-MATCHED",
  common_name: "Test-zugeordnetes Tier",
  status: "placed",
  urgency: "standard",
};

async function setup(page: Page, role: string, fail = "", profileEnclosures: unknown[] = [], incomingRequests: unknown[] = [], extraWards: unknown[] = [], region = "Berlin") {
  await page.addInitScript(({ role, region }) => {
    localStorage.setItem("test-role", role);
    localStorage.setItem("test-expert", "true");
    localStorage.setItem("test-region", region);
  }, { role, region });
  const calls: { path: string; method: string; body: unknown }[] = [];
  let storedWard = { ...ward };
  let storedAssignmentRequests = incomingRequests as Record<string, unknown>[];
  const storedDocs: Record<string, unknown>[] = [];
  let storedMessages: Record<string, unknown>[] = [
    { id: "message-1", sender_id: "authority-1", recipient_id: "user_test", body: "Bitte um Rückmeldung zur Aufnahme des Tieres.", read_at: null, created_at: "2026-11-19T09:00:00Z" },
  ];
  let storedDuties: Record<string, unknown>[] = [
    { id: "duty-test", case_code: "WARD-TEST", title: "Klimaprotokoll erfassen", category: "Klima", priority: "hoch", due_at: "2026-11-19T20:00:00Z", done: false },
    { id: "duty-later", case_code: "WARD-TEST", title: "Vet-Telefonat · Statusupdate Kobra", category: "Medizin", priority: "hoch", due_at: "2026-11-21T14:00:00Z", done: false },
  ];
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.hostname === "127.0.0.1") return route.continue();
    if (url.hostname === "photon.komoot.io") {
      const coordinates = url.searchParams.get("q")?.includes("14467") ? [13.065, 52.4] : [13.405, 52.52];
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ features: [{ geometry: { coordinates } }] }) });
    }
    // No test can reach a real account, database, email provider or map service.
    if (url.hostname !== "ux-fixture.supabase.co") return route.abort();
    const path = url.pathname.split("/").at(-1)!;
    let body: Record<string, unknown> | null = null;
    try { body = request.postDataJSON(); } catch { /* binary upload */ }
    calls.push({ path, method: request.method(), body });
    if (request.method() === "OPTIONS") return route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
    const headers: Record<string, string> = {
      "access-control-allow-origin": "*",
      "access-control-expose-headers": "Content-Range",
      "content-type": "application/json",
    };
    if (request.method() === "HEAD") {
      const count = (path === "sentinel_applications" && role === "admin") || (path === "ward_listings" && role === "sentinel") ? 1
        : path === "messages" ? storedMessages.filter((row) => row.recipient_id === "user_test" && !row.read_at).length : 0;
      headers["content-range"] = count ? `0-${count - 1}/${count}` : "*/0";
    }
    if (path === fail || `${path}:${request.method()}` === fail) return route.fulfill({ status: fail.includes(":") ? 400 : 503, headers, body: JSON.stringify({ message: "Test outage" }) });
    if (url.pathname.endsWith("/rpc/respond_authority_ward_assignment_request")) {
      storedAssignmentRequests = storedAssignmentRequests.filter((item) => item.id !== body?.p_id);
      return route.fulfill({ status: 200, headers, body: JSON.stringify(body?.p_accept ? "accepted" : "declined") });
    }
    if (url.pathname.endsWith("/rpc/create_case_file")) return route.fulfill({status:200,headers,body:JSON.stringify("case-file-test")});
    if (url.pathname.endsWith("/rpc/archive_document")) {
      const input = (body ?? {}) as Record<string, unknown>;
      const previous = input.p_supersedes_id ? storedDocs.find((row) => row.id === input.p_supersedes_id) : undefined;
      const row = {
        id: `doc-${storedDocs.length + 1}`, root_id: previous?.root_id ?? `root-${storedDocs.length + 1}`,
        owner_id: "user_test", template_id: input.p_template_id, title: input.p_title,
        scope: input.p_scope, status: input.p_status, version: previous ? Number(previous.version) + 1 : 1,
        ward_id: input.p_ward_id ?? null, case_file_id: input.p_case_file_id ?? null,
        animal_ids: input.p_animal_ids ?? [], reference: input.p_reference ?? null,
        recipient: input.p_recipient ?? null, legal_basis: input.p_legal_basis ?? null,
        data: input.p_data ?? {}, supersedes_id: input.p_supersedes_id ?? null,
        created_at: new Date().toISOString(),
      };
      storedDocs.push(row);
      return route.fulfill({ status: 200, headers, body: JSON.stringify(row.id) });
    }
    if (url.pathname.endsWith("/rpc/match_ward_interest")) {
      return route.fulfill({ status: 200, headers, body: JSON.stringify(null) });
    }
    if (url.pathname.includes("/storage/v1/object/sign/") && request.method() === "POST") return route.fulfill({ status: 200, headers, body: JSON.stringify(((body?.paths ?? []) as string[]).map((path) => ({ path, signedURL: `/object/sign/ward-images/${path}?token=test`, error: null }))) });
    if (url.pathname.includes("/storage/v1/object/") && request.method() === "POST") return route.fulfill({ status: 200, headers, body: JSON.stringify({ Key: url.pathname.split("/object/")[1] }) });
    if (url.pathname.includes("/storage/v1/object/") && request.method() === "GET") return route.fulfill({ status: 200, contentType: "image/png", body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=", "base64") });
    let data: unknown[] = ({
      ward_listings: [storedWard, ...extraWards],
      document_archive: storedDocs,
      case_files: [{id:"case-file-test",owner_id:"user_test",reference:"F-TEST",title:"Gemeinsame Sicherstellung",authority_name:"Amt Test",authority_reference:null,event_date:null,event_location:null,shared_origin:"Gemeinsamer Fundort",notes:null,created_at:"2026-11-19T12:00:00Z"}],
      case_file_wards: [],
      authority_ward_assignment_requests: storedAssignmentRequests,
      messages: storedMessages,
      list_message_contacts: [
        { user_id: "authority-1", display_name: "Amt Test", role: "behoerde", region: "Berlin" },
        { user_id: "other", display_name: "Sentinel Potsdam", role: "sentinel", region: "Brandenburg" },
      ],
      duties: storedDuties,
      care_logs: [{
        id: "log-test-1", ward_id: ward.id, author_name: "Test Person", type: "Beobachtung",
        note: "Tier aktiv, Temperatur im Zielbereich.",
        rationale: "Verhalten ruhig und Futteraufnahme dokumentiert.",
        metrics: { tempC: 27.5, humidity: 65, behavior: "ruhig" },
        hash: "test-chain-001", created_at: "2026-11-18T09:30:00Z",
      }],
      cites_species: [{ full_name: "Python regius", current_listing: "II" }, { full_name: "Testudo hermanni", current_listing: "II" }], sentinel_applications: [{ ...app, status: role === "user" ? "pending" : "approved" }],
      profiles: [{ id: "user_test", display_name: "Test Person", enclosures: profileEnclosures }],
      shelters: [shelter], shelter_directory: [shelter], shelter_contacts: [],
      list_sentinels: [
        { ...app, pledge_data: { questionnaire: { zip: "10115", city: "Berlin" } } },
        { ...app, user_id: "other", full_name: "Sentinel Potsdam", region: "Brandenburg", pledge_data: { questionnaire: { zip: "14467", city: "Potsdam" } } },
      ],
      sentinel_region_counts: [{ region: "Berlin", total: 1 }, { region: "Bayern", total: 1 }],
      identification_requests: [{ id: "request-1", common_name: "Unbekannte Agame", photos: [], description: "Bitte bestimmen", created_at: "2026-11-01T12:00:00Z", status: "open" }],
      ward_interest: [
        { id: "interest-incoming", ward_id: ward.id, applicant_id: "other", message: "Übernahme durch meine Pflegestelle möglich.", consultation_requested: true, status: "open", created_at: "2026-11-10T09:00:00Z", ward: { common_name: ward.common_name, case_code: ward.case_code } },
        { id: "interest-mine", ward_id: "20000000-0000-0000-0000-000000000002", applicant_id: "user_test", message: "Ich kann das Chamäleon übernehmen.", consultation_requested: false, status: "open", created_at: "2026-11-11T09:00:00Z", ward: { common_name: "Test-Chamäleon", case_code: "WARD-REVIEW" } },
      ],
    } as Record<string, unknown[]>)[path] ?? [];
    if (path === "ward_listings") {
      const ownerId = url.searchParams.get("owner_id")?.replace(/^eq\./, "");
      const shelterId = url.searchParams.get("shelter_id")?.replace(/^eq\./, "");
      const statusIn = url.searchParams.get("status");
      if (ownerId) data = data.filter((row) => (row as { owner_id?: string }).owner_id === ownerId);
      if (shelterId) data = data.filter((row) => (row as { shelter_id?: string }).shelter_id === shelterId);
      if (statusIn?.startsWith("in.")) { const allowed = statusIn.slice(3).replace(/[()"]/g, "").split(","); data = data.filter((row) => allowed.includes((row as { status?: string }).status ?? "")); }
    }
    if (path === "ward_interest") {
      const applicantId = url.searchParams.get("applicant_id")?.replace(/^eq\./, "");
      if (applicantId) data = data.filter((row) => (row as { applicant_id?: string }).applicant_id === applicantId);
    }
    if (path === "care_logs" && url.searchParams.has("ward_id")) {
      const wardId = url.searchParams.get("ward_id")?.replace(/^eq\./, "");
      data = data.filter((row) => (row as { ward_id?: string }).ward_id === wardId);
    }
    if (path === "sentinel_applications" && url.searchParams.get("status") === "eq.pending" && role !== "user") data = [{ ...app, status: "pending" }];
    if (path === "messages" && request.method() === "POST") {
      const row = { id: `message-${storedMessages.length + 1}`, read_at: null, created_at: new Date().toISOString(), ...body };
      storedMessages = [...storedMessages, row];
      data = [row];
    } else if (path === "duties" && request.method() === "POST") {
      const row = { id: `duty-${storedDuties.length + 1}`, done: false, created_at: new Date().toISOString(), ...body };
      storedDuties = [row, ...storedDuties];
      data = [row];
    } else if (request.method() !== "GET" && request.method() !== "HEAD" && !url.pathname.includes("/rpc/")) data = [{ id: "saved", ...body }];
    if (path === "ward_listings" && ["POST", "PATCH"].includes(request.method())) { storedWard = { ...storedWard, ...body }; data = [storedWard]; }
    const singular = request.headers().accept?.includes("vnd.pgrst.object");
    return route.fulfill({ status: 200, headers, body: JSON.stringify(singular ? data[0] ?? null : data) });
  });
  return calls;
}

for (const [role, path, title] of [
  ["sentinel", "/care", "Pflege-Log."], ["einrichtung", "/shelters", "Test-Einrichtung"],
  ["behoerde", "/behoerde", /Dashboard|Berlin/], ["admin", "/admin", /Review|Admin|Bewerbungen/],
  ["user", "/dashboard", /Willkommen/],
] as const) {
  test(`${role}: dashboard, navigation and mobile reflow`, async ({ page }) => {
    const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message));
    await setup(page, role); await page.emulateMedia({ reducedMotion: "reduce" }); await page.goto(path);
    await expect(page.locator("h1")).toContainText(title);
    if (role === "einrichtung") {
      await expect(page.getByRole("button", { name: "Übersicht (Alternative)" })).toBeVisible();
      await page.getByRole("button", { name: "Übersicht (Alternative)" }).click();
      await expect(page.getByRole("heading", { name: "Was steht an?" })).toBeVisible();
      await page.getByRole("button", { name: "Profil", exact: true }).click();
    }
    await expect(page.getByRole("button", { name: "Menü öffnen" })).toBeVisible();
    await page.getByRole("button", { name: "Menü öffnen" }).click();
    await expect(page.getByRole("navigation", { name: "Mobile Navigation" }).getByRole("link", { name: "Konto" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    await page.setViewportSize({ width: 375, height: 812 });
    const overflow = await page.evaluate(() => [...document.querySelectorAll("main *")].filter((el) => el.getBoundingClientRect().right > innerWidth + 1).slice(0, 12).map((el) => ({ tag: el.tagName, class: el.className, right: el.getBoundingClientRect().right })));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), JSON.stringify(overflow)).toBeTruthy();
    await page.screenshot({ path: `test-results/ux/${role}-mobile.png`, fullPage: true });
    for (const width of [768, 1024]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${role} overflows at ${width}px`).toBeTruthy();
    }
    if (role === "sentinel") {
      await page.goto("/workspace");
      await expect(page).toHaveURL("/workspace");
      await expect(page.getByRole("heading", { name: "Heute im Tierheim", level: 1 })).toBeVisible();
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.screenshot({ path: ".impeccable/review/desktop.png", fullPage: true });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.screenshot({ path: ".impeccable/review/mobile.png", fullPage: true });
      await page.goto(path);
    }
    await page.setViewportSize({ width: 1536, height: 1000 });
    await expect(page.getByRole("navigation", { name: "Hauptnavigation", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Switch to light mode" }).click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    await page.screenshot({ path: `test-results/ux/${role}-desktop-light.png`, fullPage: true });
    expect(errors).toEqual([]);
  });
}

test("accent picker only lives in the header dropdown and keeps its horizontal bar style", async ({ page }) => {
  await page.goto("/start");
  await expect(page.getByRole("group", { name: "Akzentfarbe wählen" })).toHaveCount(0);
  const trigger = page.getByRole("button", { name: "Akzentfarbe wählen" });
  await trigger.click();
  const group = page.getByRole("group", { name: "Akzentfarbe wählen" });
  await expect(group).toBeVisible();
  const [triggerBox, groupBox] = [await trigger.boundingBox(), await group.boundingBox()];
  expect(triggerBox && groupBox).toBeTruthy();
  expect(Math.abs(triggerBox!.x + triggerBox!.width / 2 - (groupBox!.x + groupBox!.width / 2))).toBeLessThan(2);
  await page.screenshot({ path: "test-results/ux/accent-picker.png" });
  await group.getByRole("button", { name: "Lila" }).click();
  await expect(page.locator("[data-acc]").first()).toHaveAttribute("data-acc", "lila");
  await expect(group).toBeHidden();
  await page.setViewportSize({ width: 375, height: 812 });
  await trigger.click();
  await expect(group).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy();
  await page.screenshot({ path: "test-results/ux/accent-picker-mobile.png" });
});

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

test("admin starts at application review and opens details as a mobile screen", async ({ page }) => {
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

test("approved animal workspace opens directly on its inventory", async ({ page }) => {
  await setup(page, "sentinel");
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/wards");
  await expect(page.getByRole("heading", { name: "Tiere", level: 1 })).toBeVisible();
  await expect(page.getByText("Dies ist kein Marktplatz", { exact: false })).toHaveCount(0);
  await expect(page.getByRole("searchbox", { name: "Wards durchsuchen" })).toBeVisible();
  await page.screenshot({ path: "test-results/ux/wards-workspace-mobile.png", fullPage: true });
});

// The retired phase/workbench-mode tests are replaced by native workspace journeys below.

test("care outage never shows demo profile and offers retry", async ({ page }) => {
  await setup(page, "sentinel", "ward_listings"); await page.goto("/care");
  await expect(page.getByRole("alert")).toContainText("Pflegebereich nicht verfügbar", { timeout: 15_000 });
  await expect(page.getByRole("button", { name: "Erneut versuchen" })).toBeVisible();
  await expect(page.getByText("Dr. K. Hoffmann")).toHaveCount(0);
});

test("government can manage animals; details trap keyboard focus", async ({ page }) => {
  await setup(page, "behoerde"); await page.goto("/wards");
  await expect(page.getByRole("button", { name: "Ward einstellen" })).toBeVisible();
  await page.getByRole("heading", { name: "Test-Bartagame" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  for (let i = 0; i < 15; i++) await page.keyboard.press("Tab");
  expect(await page.getByRole("dialog").evaluate((dialog) => dialog.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Escape"); await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("staff directory exposes nationwide candidates", async ({ page }) => {
  await setup(page, "einrichtung"); await page.goto("/sentinels");
  await expect(page.getByText("Sentinel Potsdam", { exact: true })).toBeVisible();
});

test("pending applicant sees a status instead of another wizard", async ({ page }) => {
  await setup(page, "user"); await page.goto("/sentinel/apply");
  await expect(page).toHaveURL(/dashboard/);
  await expect(page.getByText("Eingegangen", { exact: true })).toBeVisible();
});


test("authority sees critical priority and can generate case documents", async ({ page }) => {
  await setup(page, "behoerde"); await page.goto("/behoerde");
  await page.getByRole("button", { name: "Dokumente", exact: true }).click();
  await expect(page.getByLabel("Ort der Maßnahme")).toBeVisible();
  await page.getByLabel("Ort der Maßnahme").fill("Testort");
  await page.getByLabel("Rechtsgrundlage").fill("Test-Bescheid");
  await page.getByLabel("Sachverhalt / Anlass").fill("Testfund zur Versorgung");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Dokument erstellen (PDF + JSON)", exact: true }).click();
  expect((await download).suggestedFilename()).toMatch(/\.zip$/);
});

test("admin explicitly selects expert qualification when reviewing", async ({ page }) => {
  const calls = await setup(page, "admin"); await page.goto("/admin");
  await page.getByText("Test Person", { exact: true }).first().click();
  await expect(page.getByLabel("Freigegebene Qualifikationsstufe")).toHaveValue("S4");
  await page.getByLabel("Freigegebene Qualifikationsstufe").selectOption("S3");
  page.on("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: /Freigeben|Genehmigen|Approve/i }).click();
  await expect.poll(() => calls.find((c) => c.path === "review_sentinel_application")?.body).toMatchObject({ p_tier: "S3", p_status: "approved" });
});

test("failed enclosure save retains the user's draft", async ({ page }) => {
  await setup(page, "sentinel", "profiles:PATCH"); await page.goto("/care");
  await page.getByRole("button", { name: "Erste Anlage anlegen" }).click();
  await page.getByLabel("Kürzel").fill("TEST-1");
  await page.getByRole("button", { name: /Anlage speichern|Speichern/ }).click();
  await expect(page.getByText("Nicht gespeichert. Deine Eingaben bleiben erhalten. Bitte erneut versuchen.")).toBeVisible();
  await expect(page.getByLabel("Kürzel")).toHaveValue("TEST-1");
});

test("sentinel assigns each ward to an enclosure and dashboard occupancy follows it", async ({ page }) => {
  const calls = await setup(page, "sentinel", "", [
    { id: "T-01", type: "Terrarium-Trocken", sizeCm: "120×60×60", status: "frei" },
  ]);
  await page.goto("/care");
  await expect(page.getByText("0 von 1 Plätzen belegt")).toBeVisible();
  await page.getByRole("combobox", { name: "Terrarium für WARD-TEST · Pflicht" }).click();
  await page.getByRole("option", { name: "T-01 · Terrarium-Trocken" }).click();
  await expect(page.getByText("1 von 1 Plätzen belegt")).toBeVisible();
  await expect(page.getByText("Alle Tiere zugeordnet")).toBeVisible();
  await expect.poll(() => calls.find((call) => call.path === "profiles" && call.method === "PATCH")?.body)
    .toMatchObject({ enclosures: [{ id: "T-01", occupiedBy: "WARD-TEST", status: "belegt" }] });
});

test("sentinel can accept or decline an authority's ward assignment request", async ({ page }) => {
  const calls = await setup(page, "sentinel", "", [], [
    { id: "request-accept", ward_id: "ward-2", authority_id: "gov-1", sentinel_id: "user_test", message: null, status: "open", created_at: "2026-11-01T12:00:00Z", ward: { case_code: "WARD-2", common_name: "Test-Kobra", region: "Berlin", urgency: "critical" } },
    { id: "request-decline", ward_id: "ward-3", authority_id: "gov-1", sentinel_id: "user_test", message: "Dringende Unterbringung", status: "open", created_at: "2026-11-01T13:00:00Z", ward: { case_code: "WARD-3", common_name: "Test-Python", region: "Berlin", urgency: "urgent" } },
  ]);
  await page.goto("/care");
  await expect(page.getByText("Test-Kobra · WARD-2")).toBeVisible();
  await page.getByRole("button", { name: "Annehmen" }).first().click();
  await expect(page.getByText("Test-Python · WARD-3")).toBeVisible();
  await page.getByRole("button", { name: "Ablehnen" }).first().click();
  await expect(page.getByRole("heading", { name: "Tieranfragen von Behörden" })).toHaveCount(0);
  expect(calls.filter((call) => call.path === "respond_authority_ward_assignment_request").map((call) => call.body)).toEqual([
    { p_id: "request-accept", p_accept: true },
    { p_id: "request-decline", p_accept: false },
  ]);
});

test("authority triage sends a request instead of transferring the ward immediately", async ({ page }) => {
  const calls = await setup(page, "behoerde");
  await page.goto("/behoerde");
  await page.locator("button").filter({ hasText: "Test-Bartagame" }).first().click();
  const sentinelSelect = page.getByRole("combobox", { name: "Sentinel anfragen" });
  await expect(sentinelSelect.locator('option[value="user_test"]')).toHaveCount(1, { timeout: 10_000 });
  await expect(sentinelSelect.locator('option[value="other"]')).toHaveCount(0);
  await page.getByRole("combobox", { name: "Suchradius" }).selectOption("50");
  await expect(sentinelSelect.locator('option[value="other"]')).toHaveCount(1);
  await sentinelSelect.selectOption("user_test");
  await page.getByRole("button", { name: "Anfrage senden" }).click();
  await expect.poll(() => calls.find((call) => call.path === "authority_ward_assignment_requests" && call.method === "POST")?.body)
    .toMatchObject({ ward_id: ward.id, authority_id: "user_test", sentinel_id: "user_test" });
  expect(calls.some((call) => call.path === "ward_listings" && call.method === "PATCH" && (call.body as Record<string, unknown>)?.owner_id)).toBe(false);
});


test("animal search reaches the server instead of filtering only the loaded page", async ({ page }) => {
  const calls = await setup(page, "behoerde");
  const searches: string[] = [];
  page.on("request", (request) => { const url = new URL(request.url()); if (url.pathname.endsWith("/ward_listings") && url.searchParams.has("or")) searches.push(url.searchParams.get("or")!); });
  await page.goto("/wards");
  await page.getByRole("searchbox", { name: "Wards durchsuchen" }).fill("Schildkröte");
  await expect.poll(() => searches.some((query) => query.includes("Schildkröte"))).toBe(true);
  expect(calls.some((c) => c.path === "ward_listings")).toBe(true);
});


test("sentinel can edit an owned animal without staff-only assignment controls", async ({ page }) => {
  const calls = await setup(page, "sentinel"); await page.goto("/wards");
  await page.getByRole("button", { name: /bearbeiten/i }).click();
  await expect(page.getByLabel("Bezeichnung", { exact: false })).toHaveValue("Test-Bartagame");
  await expect(page.getByLabel("Sentinel suchen")).toHaveCount(0);
  await page.getByLabel("Bezeichnung", { exact: false }).fill("Aktualisierte Bartagame");
  await page.getByRole("button", { name: "Änderungen speichern", exact: true }).click();
  await expect.poll(() => calls.find((c) => c.path === "ward_listings" && c.method === "PATCH")?.body).toMatchObject({ common_name: "Aktualisierte Bartagame", owner_id: "user_test" });
});

test("a sentinel with approved shelter access keeps both workspaces", async ({ page }) => {
  await setup(page, "dual"); await page.goto("/shelters");
  await expect(page.getByRole("heading", { name: "Test-Einrichtung", level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Menü öffnen" }).click();
  const nav = page.getByRole("navigation", { name: "Mobile Navigation" });
  await expect(nav.getByRole("link", { name: "Meine Einrichtung", exact: true })).toBeVisible();
  await nav.getByRole("link", { name: "Übersicht", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Pflege-Log." })).toBeVisible();
});

test("S4 expert can find identification requests and submit a vote", async ({ page }) => {
  const calls = await setup(page, "sentinel"); await page.goto("/care");
  await page.getByRole("button", { name: "Bestimmungshilfe", exact: true }).click();
  await expect(page.getByText("Unbekannte Agame", { exact: true })).toBeVisible();
  await page.getByLabel("Wiss. Name", { exact: true }).fill("Pogona vitticeps");
  await page.getByLabel("Sicherheit des Gutachtens").selectOption("hoch");
  await page.getByRole("button", { name: "Gutachten abgeben" }).click();
  await expect.poll(() => calls.find((c) => c.path === "identification_votes" && c.method === "POST")?.body).toMatchObject({ request_id: "request-1", species: "Pogona vitticeps", confidence: "hoch", expert_id: "user_test" });
});

test("Google sign-in keeps the requested page and has a callback route", async ({ page }) => {
  await setup(page, "anonymous"); await page.goto("/wards?search=WARD-TEST");
  await expect(page).toHaveURL(/auth/);
  await page.getByRole("button", { name: "Mit Google anmelden" }).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("test-oauth-request") ?? "null"))).toMatchObject({ redirectUrl: "/sso-callback", redirectUrlComplete: "/wards?search=WARD-TEST" });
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

test("a skipped theme transition still changes theme without an unhandled error", async ({ page }) => {
  const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message));
  await setup(page, "sentinel"); await page.goto("/care");
  await expect(page.getByRole("heading", { name: "Pflege-Log." })).toBeVisible();
  await page.evaluate(() => {
    const start = document.startViewTransition.bind(document);
    Object.defineProperty(document, "startViewTransition", { value: (update: () => void) => {
      const transition = start(update); transition.skipTransition(); return transition;
    } });
  });
  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await expect(page.getByRole("button", { name: "Switch to dark mode" })).toBeVisible();
  expect(errors).toEqual([]);
});

async function downloadedJson(page: Page, click: () => Promise<void>) {
  const download = page.waitForEvent("download"); await click();
  const file = await download;
  const zip = await JSZip.loadAsync(await readFile((await file.path())!));
  const entry = Object.values(zip.files).find((item) => item.name.endsWith(".json"))!;
  return { json: JSON.parse(await entry.async("string")), zip };
}

test("species and intake flow through save into the suggested documents", async ({ page }) => {
  const calls = await setup(page, "behoerde"); await page.goto("/wards?new=1");
  await page.getByLabel("Case-Code").fill("FOUND-001");
  await page.getByLabel("Bezeichnung", { exact: false }).fill("Königspython");
  await page.getByLabel("Wiss. Name", { exact: true }).fill("Python regius");
  await expect(page.getByLabel("Schutzstatus (aus Artverzeichnis)")).toHaveValue("II");
  await page.getByLabel("Aufnahmegrund · Verpflichtend").selectOption("found");
  await page.getByLabel("Vorgeschichte & Verhalten").fill("Auf einem Parkplatz gefunden.");
  await page.getByLabel("Pflegeanforderungen").fill("Tierärztliche Untersuchung geplant");
  await page.getByLabel("Platz- & Haltungsanforderungen").fill("Gesicherte Quarantäneunterbringung");
  await page.getByRole("button", { name: "Speichern & Dokumente" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("button", { name: "Fundtier", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Fundumstände")).toHaveValue("Auf einem Parkplatz gefunden.");
  expect(calls.find((call) => call.path === "ward_listings" && call.method === "POST")?.body).toMatchObject({ scientific_name: "Python regius", cites_listing: "II", intake_type: "found", region: "Berlin" });
  await page.getByLabel("Fundort", { exact: false }).fill("Testparkplatz");
  await page.getByLabel("Finder:in (Name)").fill("Test Finder");
  const { json } = await downloadedJson(page, () => page.getByRole("button", { name: "Dokument erstellen (PDF + JSON)", exact: true }).click());
  expect(json.case).toMatchObject({ id: "FOUND-001", species: "Python regius", cites: "II", intakeType: "found", origin: "Fund" });
  expect(json.sender.org).toBe("Test Person");
  expect(json.completion).toEqual({ draft: false, missingFields: [] });
});

test("changing species with the same appendix does not lose the automatic CITES value", async ({ page }) => {
  await setup(page, "behoerde"); await page.goto("/wards?new=1");
  const species = page.getByLabel("Wiss. Name", { exact: true });
  await species.fill("Python regius");
  await expect(page.getByLabel("Schutzstatus (aus Artverzeichnis)")).toHaveValue("II");
  await species.fill("Testudo hermanni");
  await expect(page.getByLabel("Schutzstatus (aus Artverzeichnis)")).toHaveValue("II");
  await species.fill("Unbestimmte Art");
  await expect(page.getByLabel("Schutzstatus (aus Artverzeichnis)")).toHaveValue("");
});

test("incomplete documents identify missing fields and export an explicit draft", async ({ page }) => {
  await setup(page, "behoerde"); await page.goto("/wards");
  await page.getByRole("button", { name: "Dokumente vorbereiten" }).click();
  await page.getByRole("button", { name: "Dokument erstellen (PDF + JSON)", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Ort der Maßnahme");
  const { json, zip } = await downloadedJson(page, () => page.getByRole("button", { name: "Entwurf herunterladen" }).click());
  expect(json.completion.draft).toBe(true);
  expect(json.completion.missingFields).toContain("Rechtsgrundlage");
  expect(await zip.file("MANIFEST.txt")!.async("string")).toContain("ENTWURF / unvollständig");
});

test("surrendered animal gets an intake record and mobile document forms fit", async ({ page }) => {
  await setup(page, "einrichtung"); await page.goto(`/wards?edit=${ward.id}`);
  await page.getByLabel("Aufnahmegrund · Verpflichtend").selectOption("surrendered");
  await page.getByRole("button", { name: "Speichern & Dokumente" }).click();
  await page.setViewportSize({ width: 375, height: 812 });
  await expect(page.getByRole("button", { name: "Aufnahme / Abgabe", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("Abgebende Person / Stelle").fill("Test Halter");
  await page.getByLabel("Kontakt der abgebenden Stelle").fill("test@example.test");
  const { json } = await downloadedJson(page, () => page.getByRole("button", { name: "Dokument erstellen (PDF + JSON)", exact: true }).click());
  expect(json.caseRecord.intakeType).toBe("surrendered");
  const dialog = page.getByRole("dialog");
  expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
  await dialog.locator("[data-document-scroll]").evaluate((element) => { element.scrollTop = 0; });
  await dialog.screenshot({ path: "test-results/ux/intake-documents-mobile.png" });
});

test("Dashboard-fixes photo upload cleans up files after a failed save", async ({ page }) => {
  const calls = await setup(page, "sentinel", "ward_listings:PATCH"); await page.goto("/care");
  await page.getByRole("button", { name: "Pflege & Dokumente" }).click();
  await page.getByLabel("Tierfotos hinzufügen").setInputFiles({ name: "tier.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=", "base64") });
  await expect(page.getByText("Foto-Upload fehlgeschlagen", { exact: true })).toBeVisible();
  await expect.poll(() => calls.some((call) => call.path === "ward-images" && call.method === "DELETE")).toBe(true);
});

test("Dashboard-fixes photos can be added and removed in the care workspace", async ({ page }) => {
  const calls = await setup(page, "sentinel"); await page.goto("/care");
  await page.getByRole("button", { name: "Pflege & Dokumente" }).click();
  await page.getByLabel("Tierfotos hinzufügen").setInputFiles({ name: "tier.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=", "base64") });
  await expect(page.getByRole("img", { name: "Ward-Foto" })).toBeVisible();
  expect(calls.some((call) => call.path === "ward_listings" && call.method === "PATCH")).toBe(true);
  page.on("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Foto entfernen" }).click();
  await expect(page.getByRole("img", { name: "Ward-Foto" })).toHaveCount(0);
  expect(calls.filter((call) => call.path === "ward_listings" && call.method === "PATCH").at(-1)?.body).toMatchObject({ images: [] });
});

test("document drafts survive template changes and a cancelled close", async ({ page }) => {
  await setup(page, "behoerde"); await page.goto("/wards");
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
  await page.route("**/rest/v1/cites_species?**", (route) => route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "content-type": "application/json" }, body: JSON.stringify([{ full_name: "Pogona vitticeps", current_listing: "I/II" }]) }));
  await page.goto(`/wards?edit=${ward.id}`);
  await expect(page.getByText("Artverzeichnis: CITES I/II. Die gespeicherte Angabe bleibt erhalten.")).toBeVisible();
  await expect(page.getByLabel("Schutzstatus (aus Artverzeichnis)")).toHaveValue("II");
  await page.getByRole("button", { name: "Änderungen speichern", exact: true }).click();
  await expect.poll(() => calls.find((call) => call.path === "ward_listings" && call.method === "PATCH")?.body).toMatchObject({ cites_listing: "II" });
});

test("native workspace connects daily work, inventory, animal record and care", async ({ page }) => {
  const calls = await setup(page,"einrichtung","",[],[],phaseWards);
  await page.route("**/rpc/append_care_log",async route => { const data = route.request().postDataJSON(); calls.push({path:"append_care_log",method:"POST",body:data}); await route.fulfill({contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:JSON.stringify([{id:"new-log",created_at:new Date().toISOString(),type:data.p_type,note:data.p_note,rationale:data.p_rationale,metrics:data.p_metrics,author_name:"Test Person",hash:"test-hash"}])}); });
  await page.setViewportSize({width:1440,height:1000});
  await page.goto("/workspace");
  await expect(page.getByRole("heading",{name:"Heute im Tierheim"})).toBeVisible();
  await page.screenshot({path:".impeccable/review/native-today-desktop.png",fullPage:true});
  await page.getByRole("link",{name:"Tiere & Fälle",exact:true}).click();
  await page.getByLabel("Arbeitsplatz durchsuchen",{exact:true}).fill("Bartagame");
  await expect(page.locator(".wb-animal")).toHaveCount(1);
  await page.locator(".wb-animal").click();
  await expect(page.getByRole("heading",{name:/Offene Prüfungen/})).toBeVisible();
  await expect(page.getByText("Quarantänestatus dokumentieren",{exact:true})).toBeVisible();
  await page.screenshot({path:".impeccable/review/native-record-desktop.png",fullPage:true});
  const recordUrl = page.url();
  await page.getByRole("button",{name:"Fütterung",exact:true}).click();
  await page.getByLabel("Futterart").fill("Heuschrecken");
  await page.getByLabel("Menge (g)").fill("12");
  await page.getByLabel("Beobachtung / Notiz").fill("Futter angeboten und angenommen.");
  await page.getByLabel("Details & Begründung").fill("Futter Heuschrecken angenommen, letzte Fütterung vor drei Tagen.");
  await page.getByRole("button",{name:"Pflegeeintrag speichern"}).click();
  expect(page.url()).toBe(recordUrl);
  await expect(page.getByLabel("Beobachtung / Notiz")).toHaveValue("");
  expect(calls.find(c=>c.path==="append_care_log")?.body).toMatchObject({p_ward_id:ward.id,p_type:"Fütterung",p_metrics:{feedItem:"Heuschrecken",feedAmountG:12}});
  await page.getByRole("button",{name:"Klima",exact:true}).click();
  await page.getByLabel("Temperatur (°C)").fill("28");
  page.once("dialog",dialog=>dialog.dismiss());
  await page.getByRole("link",{name:"Tiere & Fälle",exact:true}).click();
  await expect(page.getByLabel("Temperatur (°C)")).toHaveValue("28");
  await page.screenshot({path:".impeccable/review/native-care-desktop.png",fullPage:true});
});

test("native workspace housing saves assignments and excludes unavailable enclosures",async ({page})=>{
  const calls = await setup(page,"einrichtung","",[{id:"Q-1",type:"Quarantäne",sizeCm:"120 × 60 × 60",status:"frei"},{id:"R-1",type:"Terrarium-Trocken",sizeCm:"100 × 60 × 60",status:"reinigung"}]);
  await page.goto("/workspace/housing");
  await expect(page.getByLabel("Anlage für WARD-TEST").locator("option")).toHaveCount(2);
  await page.getByLabel("Anlage für WARD-TEST").selectOption("Q-1");
  await expect(page.getByText("Alle eigenen Tiere sind zugeordnet.")).toBeVisible();
  expect(calls.find(c=>c.path==="profiles" && c.method==="PATCH")?.body).toMatchObject({enclosures:expect.arrayContaining([expect.objectContaining({id:"Q-1",occupiedBy:"WARD-TEST",status:"belegt"})])});
  await page.getByRole("button",{name:"Anlage anlegen",exact:true}).click();
  await page.getByLabel("Kürzel",{exact:true}).fill("Q-1");
  await page.getByLabel("Maße in cm").fill("100 × 60 × 60");
  await page.getByRole("button",{name:"Anlage speichern",exact:true}).click();
  await expect(page.getByRole("alert")).toContainText("eindeutiges Anlagenkürzel");
});

test("native workspace report exports an explicitly unsent package",async ({page})=>{
  await setup(page,"einrichtung");
  await page.goto("/workspace/documents?case=WARD-TEST&template=report");
  await page.getByRole("button",{name:"Dokument erstellen (PDF + JSON)",exact:true}).click();
  await expect(page.getByLabel("Empfangende Behörde",{exact:false})).toBeFocused();
  await page.getByLabel("Empfangende Behörde",{exact:false}).fill("Veterinäramt Teststadt");
  await page.getByLabel("Zustand / Beobachtungen",{exact:false}).fill("Tier aktiv, frisst selbständig.");
  await page.getByLabel("Aktuelle Unterbringung",{exact:false}).fill("Quarantäneanlage Q-1");
  await page.getByLabel("Durchgeführte Maßnahmen",{exact:false}).fill("Erstaufnahme und tägliche Versorgung dokumentiert.");
  await page.getByLabel("Rückfragen / weiterer Klärungsbedarf",{exact:false}).fill("Bitte Herkunftsnachweis nachreichen.");
  const {json}=await downloadedJson(page,()=>page.getByRole("button",{name:"Dokument erstellen (PDF + JSON)",exact:true}).click());
  expect(json).toMatchObject({schema:"exoguard.authority-report/1.0",deliveryStatus:"not_sent",recipient:"Veterinäramt Teststadt",caseRecord:{id:"WARD-TEST"}});
});

for(const route of ["", "/wards", "/wards/20000000-0000-0000-0000-000000000001", "/care", "/housing", "/documents", "/documents?case=WARD-TEST", "/authority", "/contacts", "/shelters", "/account", "/placements"]){
  test(`native workspace responsive ${route || "home"}`,async({page})=>{
    await setup(page,"einrichtung","",[{id:"Q-1",type:"Quarantäne",sizeCm:"120 × 60 × 60",status:"frei"}],[],phaseWards);
    await page.setViewportSize({width:1440,height:1000});
    await page.goto(`/workspace${route}`);
    await expect(page.locator("main h1:visible")).toBeVisible();
    if(route.startsWith("/documents")) await expect(page.getByLabel("Dokumentvorlage",{exact:true})).toBeVisible();
    await page.evaluate(()=>document.fonts.ready);
    const slug=route.replace(/[^a-z0-9]+/gi,"-") || "home";
    await page.screenshot({path:`.impeccable/review/native${slug}-desktop.png`,fullPage:true});
    for(const width of [768,390]){
      await page.setViewportSize({width,height:844});
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${route} overflow at ${width}`).toBeTruthy();
    }
    await page.screenshot({path:`.impeccable/review/native${slug}-mobile.png`,fullPage:true});
  });
}

test("native workspace intake persists a complete animal and opens its record",async({page})=>{
  const calls=await setup(page,"einrichtung");
  await page.goto("/workspace/wards/manage?new=1");
  await expect(page.getByRole("heading",{name:"Tier aufnehmen",exact:true})).toBeVisible();
  await page.getByLabel("Fallnummer",{exact:false}).fill("WARD-NEW");
  await page.getByLabel("Bezeichnung",{exact:false}).fill("Neue Bartagame");
  await page.getByLabel("Aufnahmegrund",{exact:false}).selectOption("surrendered");
  await page.getByLabel("Vorgeschichte & Verhalten",{exact:false}).fill("Abgabe wegen Umzug, frisst regelmäßig.");
  await page.getByLabel("Pflegeanforderungen",{exact:false}).fill("Fütterung und Klimakontrolle dokumentieren.");
  await page.getByLabel("Haltungsanforderungen",{exact:false}).fill("Ausreichend großes Terrarium mit Temperaturzonen.");
  await page.setViewportSize({width:390,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
  await page.screenshot({path:".impeccable/review/native-intake-mobile.png",fullPage:true});
  await page.getByRole("button",{name:"Tier aufnehmen & Akte öffnen"}).click();
  await expect(page.getByRole("heading",{name:"Neue Bartagame",exact:true})).toBeVisible();
  expect(calls.find(c=>c.path==="ward_listings"&&c.method==="POST")?.body).toMatchObject({case_code:"WARD-NEW",intake_type:"surrendered",owner_id:"user_test",shelter_id:"shelter-1"});
});

test("native workspace retry and unauthorized roles preserve honest states",async({page})=>{
  await setup(page,"einrichtung","duties");
  await page.goto("/workspace");
  await expect(page.getByText("Arbeitsplatz nicht verfügbar",{exact:true})).toBeVisible({timeout:15000});
  await expect(page.getByRole("button",{name:/erneut|versuchen/i})).toBeVisible();
  await page.addInitScript(()=>localStorage.setItem("test-role","user"));
  await page.reload();
  await expect(page.getByRole("heading",{name:"Dein Zugang"})).toBeVisible();
  await expect(page.getByRole("link",{name:"Unterbringung",exact:true})).toHaveCount(0);
});

test("sentinel browses the adoption place, expresses and withdraws interest",async({page})=>{
  const calls=await setup(page,"sentinel","",[],[],phaseWards);
  await page.goto("/workspace/placements");
  await expect(page.getByRole("heading",{name:"Vermittlung & Adoption",exact:true})).toBeVisible();
  await expect(page.getByRole("heading",{name:"Tiere zur Übernahme",exact:true})).toBeVisible();
  await expect(page.getByRole("heading",{name:"Test-Bartagame",exact:true}).first()).toBeVisible();
  await expect(page.getByText("Deine Bekundung: Offen",{exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Interesse bekunden",exact:true}).click();
  await page.getByLabel("Nachricht an die Einrichtung",{exact:false}).fill("Terrarium vorhanden, Erfahrung mit Agamen.");
  await page.getByRole("button",{name:"Bekundung senden",exact:true}).click();
  await expect.poll(()=>calls.some(c=>c.path==="ward_interest"&&c.method==="POST")).toBeTruthy();
  expect(calls.find(c=>c.path==="ward_interest"&&c.method==="POST")?.body).toMatchObject({ward_id:ward.id,applicant_id:"user_test"});
  page.once("dialog",dialog=>dialog.accept());
  await page.getByRole("button",{name:"Zurückziehen",exact:true}).click();
  await expect.poll(()=>calls.some(c=>c.path==="ward_interest"&&c.method==="PATCH")).toBeTruthy();
  expect(calls.find(c=>c.path==="ward_interest"&&c.method==="PATCH")?.body).toMatchObject({status:"withdrawn"});
});

test("shelter confirms an incoming interest and tracks animals in external care",async({page})=>{
  const calls=await setup(page,"einrichtung","",[],[],[transferredWard]);
  await page.goto("/workspace/placements");
  await expect(page.getByRole("heading",{name:"Eingehende Bekundungen",exact:true})).toBeVisible();
  await expect(page.getByText("Sentinel Potsdam",{exact:false}).first()).toBeVisible();
  await expect(page.getByRole("heading",{name:"Tiere in externer Pflege",exact:true})).toBeVisible();
  await expect(page.getByRole("link",{name:/Test-zugeordnetes Tier/})).toBeVisible();
  page.once("dialog",dialog=>dialog.accept());
  await page.locator("article").filter({hasText:"Sentinel Potsdam"}).getByRole("button",{name:"Zuweisen",exact:true}).click();
  await expect.poll(()=>calls.some(c=>c.path==="match_ward_interest")).toBeTruthy();
});

test("shelter assigns an animal directly to a sentinel from its record",async({page})=>{
  const calls=await setup(page,"einrichtung");
  await page.goto(`/workspace/wards/${ward.id}`);
  await page.locator("summary").filter({hasText:"Vermittlung, Bekundungen"}).click();
  await expect(page.getByRole("heading",{name:"Vermittlung & Pflegestelle",exact:true})).toBeVisible();
  await expect(page.getByText("Im eigenen Bestand",{exact:true})).toBeVisible();
  await page.getByLabel("Sentinel zuweisen (optional)",{exact:true}).selectOption("other");
  page.once("dialog",dialog=>dialog.accept());
  await page.getByRole("button",{name:"Tier zuweisen",exact:true}).click();
  await expect.poll(()=>calls.some(c=>c.path==="ward_listings"&&c.method==="PATCH"&&(c.body as {owner_id?:string}).owner_id==="other")).toBeTruthy();
});

test("regular applicant reaches the adoption gate instead of animal data",async({page})=>{
  await setup(page,"user");
  await page.goto("/workspace/placements");
  await expect(page.getByRole("heading",{name:"Freigegebener Zugang erforderlich",exact:true})).toBeVisible();
  await expect(page.getByRole("link",{name:"Als Pflegestelle bewerben",exact:true})).toBeVisible();
  await expect(page.getByRole("heading",{name:"Tiere zur Übernahme"})).toHaveCount(0);
});

test("integrated workspace keeps edits, tasks and document drafts in the animal context",async({page})=>{
  const calls=await setup(page,"einrichtung","",[],[],phaseWards);
  await page.goto("/workspace/wards");
  await page.getByRole("button",{name:"Tierdaten bearbeiten",exact:true}).click();
  await page.getByLabel("Bezeichnung",{exact:false}).fill("Bartagame aktualisiert");
  await page.getByRole("button",{name:"Änderungen speichern",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Bartagame aktualisiert",exact:true})).toBeVisible();
  expect(new URL(page.url()).pathname).toBe("/workspace/wards");
  expect(calls.some(c=>c.path==="ward_listings"&&c.method==="PATCH")).toBeTruthy();
  const tasks=page.getByRole("region",{name:"Aufgaben für dieses Tier"});
  await tasks.getByRole("button",{name:"Aufgabe",exact:true}).click();
  await expect(tasks.getByLabel("Tier",{exact:true})).toHaveValue("WARD-TEST");
  await tasks.getByLabel("Aufgabe *",{exact:true}).fill("Befund nachfordern");
  await tasks.getByRole("combobox",{name:/Kategorie/}).selectOption("Medizin");
  await tasks.getByLabel("Tier",{exact:true}).selectOption("WARD-REVIEW");
  await tasks.getByRole("button",{name:"Aufgabe",exact:true}).click();
  await tasks.getByRole("button",{name:"Aufgabe",exact:true}).click();
  await expect(tasks.getByLabel("Tier",{exact:true})).toHaveValue("WARD-REVIEW");
  await expect(tasks.getByRole("combobox",{name:/Kategorie/})).toHaveValue("Medizin");
  page.once("dialog",d=>d.dismiss());
  await page.locator(".wb-animal").filter({hasText:"Test-Chamäleon"}).click();
  await expect(tasks.getByLabel("Aufgabe *",{exact:true})).toHaveValue("Befund nachfordern");
  await tasks.getByLabel("Aufgabe *",{exact:true}).fill("");
  await page.getByRole("button",{name:"Dokument erstellen",exact:true}).click();
  await page.getByLabel("Dokumentvorlage",{exact:true}).selectOption("report");
  await page.getByLabel("Empfangende Behörde",{exact:false}).fill("Amt Test");
  await page.getByLabel("Dokumentvorlage",{exact:true}).selectOption("intake");
  await page.getByLabel("Dokumentvorlage",{exact:true}).selectOption("report");
  await expect(page.getByLabel("Empfangende Behörde",{exact:false})).toHaveValue("Amt Test");
  await page.locator("#wb-documents > summary").click();
  page.once("dialog",d=>d.dismiss());
  await page.locator(".wb-animal").filter({hasText:"Test-Chamäleon"}).click();
  await expect(page.getByRole("heading",{name:"Bartagame aktualisiert",exact:true})).toBeVisible();
});

test("integrated workspace captures light and tablet views after forms settle",async({page})=>{
  await page.emulateMedia({reducedMotion:"reduce"});
  await setup(page,"einrichtung","",[],[],phaseWards);
  await page.setViewportSize({width:1440,height:1000});
  await page.goto("/workspace/documents?template=report");
  await expect(page.getByLabel("Empfangende Behörde",{exact:false})).toBeVisible();
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.screenshot({path:".impeccable/review/workbench-report-desktop.png",fullPage:true});
  await page.getByRole("button",{name:"Switch to light mode"}).click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await page.screenshot({path:".impeccable/review/workbench-light-desktop.png",fullPage:true});
  await page.setViewportSize({width:768,height:1000});
  await page.screenshot({path:".impeccable/review/workbench-tablet.png",fullPage:true});
});


test("multi-animal case file creates an atomic shared case and keeps individual animal records",async({page})=>{
  const calls=await setup(page,"einrichtung","",[],[],phaseWards);
  await page.goto("/workspace/wards");
  await page.getByRole("button",{name:"Fallakte erstellen"}).click();
  await page.getByLabel("Fallnummer *").fill("F-2026-17");
  await page.getByLabel("Vorgang *").fill("Gemeinsame Sicherstellung");
  await page.getByLabel("Behörde",{exact:true}).fill("Veterinäramt Berlin");
  await page.getByRole("group",{name:"Tiere diesem Vorgang zuordnen"}).getByLabel("Test-Bartagame").check();
  await page.getByRole("group",{name:"Tiere diesem Vorgang zuordnen"}).getByLabel("Test-Chamäleon").check();
  await page.getByRole("button",{name:"Fallakte anlegen"}).click();
  await expect.poll(()=>calls.some(c=>c.path==="create_case_file")).toBeTruthy();
  expect(calls.find(c=>c.path==="create_case_file")?.body).toMatchObject({p_reference:"F-2026-17",p_ward_ids:[ward.id,phaseWards[0].id]});
  await expect(page.getByRole("article").filter({hasText:"Gemeinsame Sicherstellung"}).getByText("2 Tiere")).toBeVisible();
});

test("origin data draft pulls animal species and CITES into an explicitly unverified package",async({page})=>{
  await setup(page,"einrichtung");await page.goto("/workspace/documents");
  await page.getByRole("button",{name:"Entwurf vorbereiten"}).click();
  await page.getByLabel("Herkunftsstelle / Vorhalter").fill("Vorhalter Test");
  const {json}=await downloadedJson(page,()=>page.getByRole("button",{name:"PDF + Daten herunterladen"}).click());
  expect(json).toMatchObject({schema:"exoguard.origin-record/1.0",status:"draft",caseCode:"WARD-TEST",species:"Pogona vitticeps",citesListing:"II",sourceName:"Vorhalter Test",evidenceVerified:false});
});

test("document assessment separates provenance preparation from legal checks",async({page})=>{
  await setup(page,"einrichtung");
  await page.goto("/workspace/documents");
  const assessment=page.getByRole("region",{name:"Automatische Dokumentprüfung"});
  await expect(assessment.getByText("CITES I–III ist kein EU-Anhang A–D.",{exact:false})).toBeVisible();
  await expect(assessment.getByRole("button",{name:/Artenschutzrechtliche Bestandsanzeige/})).toContainText("Prüfen");
  await assessment.getByRole("button",{name:/Herkunftsnachweis \/ Legalitätsnachweis/}).click();
  await expect(page.locator("#doc-catalog-editor").getByRole("heading",{name:"Herkunftsnachweis / Legalitätsnachweis"})).toBeVisible();
  await expect(assessment.getByText("EU-Anhang und nationalen Schutzstatus prüfen",{exact:false}).first()).toBeVisible();
});

test("document catalog archives revisions and derives registers from visible stock",async ({page})=>{
  await setup(page,"einrichtung");await page.goto("/workspace/documents");
  await expect(page.getByRole("heading",{name:"Tierstammblatt / Tierakte"})).toBeVisible();
  await page.getByLabel("Art der Kennzeichnung").selectOption("Transponder (ISO 11784/85)");
  await page.getByLabel("Kennzeichen / Transponder-Nr. / Ring-Nr.").fill("TR-123");
  await page.getByRole("button",{name:"Im Archiv speichern"}).click();
  await expect(page.getByText("Version im Archiv gespeichert.")).toBeVisible();
  await expect(page.getByText("Version 1",{exact:false})).toBeVisible();
  const {json:archived}=await downloadedJson(page,()=>page.getByRole("button",{name:"Archiv-PDF"}).click());
  expect(archived).toMatchObject({templateId:"tier-stammblatt",values:{markerId:"TR-123"}});
  await page.getByRole("button",{name:"Neue Version"}).click();
  await page.getByLabel("Zusätzliche Angaben").first().fill("Korrektur nach Prüfung");
  await page.getByRole("button",{name:"Neue Version speichern"}).click();
  await expect(page.getByRole("button",{name:"2 Versionen"})).toBeVisible();
  const {json}=await downloadedJson(page,()=>page.getByRole("button",{name:"PDF + Daten erstellen"}).click());
  expect(json).toMatchObject({schema:"exoguard.document/1.0",templateId:"tier-stammblatt",values:{markerId:"TR-123"}});
  const {json:register}=await downloadedJson(page,()=>page.getByRole("article").filter({hasText:"Aufnahme- und Auslieferungsbuch"}).getByRole("button",{name:"Register erstellen"}).click());
  expect(register).toMatchObject({schema:"exoguard.document/1.0",templateId:"register-artenschutzbuch"});
  expect(register.animals[0]).toMatchObject({caseCode:"WARD-TEST",species:"Pogona vitticeps"});
});

test("case-file documents include every member and the shared case facts",async ({page})=>{
  await setup(page,"einrichtung","",[],[],phaseWards);
  await page.goto("/workspace/wards");
  await page.getByRole("button",{name:"Fallakte erstellen"}).click();
  await page.getByLabel("Fallnummer *").fill("F-DOCS");
  await page.getByLabel("Vorgang *").fill("Gemeinsame Sicherstellung");
  await page.getByRole("group",{name:"Tiere diesem Vorgang zuordnen"}).getByLabel("Test-Bartagame").check();
  await page.getByRole("group",{name:"Tiere diesem Vorgang zuordnen"}).getByLabel("Test-Chamäleon").check();
  await page.getByRole("button",{name:"Fallakte anlegen"}).click();
  const article=page.getByRole("article").filter({hasText:"Gemeinsame Sicherstellung"}).filter({hasText:"2 Tiere"});
  await article.getByText("Dokumente für diesen Vorgang").click();
  await expect(article.getByText("2 Tier(e) im Dokument")).toBeVisible();
  const {json}=await downloadedJson(page,()=>article.getByRole("button",{name:"PDF + Daten erstellen"}).click());
  expect(json).toMatchObject({schema:"exoguard.document/1.0",templateId:"tier-stammblatt",caseFile:{title:"Gemeinsame Sicherstellung"}});
  expect(json.animals).toHaveLength(2);
});

test("sidebar board replaces the global KPI strip and links messages, tasks and dates",async({page})=>{
  await setup(page,"sentinel","",[],[],phaseWards);
  await page.setViewportSize({width:1440,height:900});
  await page.goto("/workspace");
  const board=page.getByRole("region",{name:"Meldungen und Termine"});
  await expect(board).toBeVisible();
  await expect(page.locator(".wb-operating-line")).toHaveCount(0);
  await expect(page.getByText("Tiere im Zugriff")).toHaveCount(0);
  await expect(page.getByRole("navigation",{name:"Arbeitsbereiche"}).getByRole("link",{name:"Nachrichten"})).toBeVisible();
  await expect(board.getByRole("link",{name:/Nachrichten/})).toContainText("1");
  await expect(board.getByRole("link",{name:/Aufgaben offen/})).toContainText("2");
  await expect(board.getByLabel(/Kalender/)).toBeVisible();
});

test("calendar colors open tasks and appointments and previews their details",async({page})=>{
  await page.clock.install({time:new Date("2026-11-20T10:00:00+01:00")});
  await setup(page,"einrichtung");
  await page.setViewportSize({width:1440,height:900});
  await page.goto("/workspace");
  const tasks=page.getByRole("region",{name:"Aufgabenliste"});
  const calendar=page.getByLabel(/Kalender November 2026/);
  const create=async(kind:"Aufgabe"|"Termin",title:string,date:string,priority:string)=>{
    await tasks.getByRole("button",{name:kind,exact:true}).click();
    await tasks.getByLabel(`${kind} *`,{exact:true}).fill(title);
    await tasks.getByLabel(kind==="Termin"?"Termin am *":"Fällig am *",{exact:true}).fill(date);
    await tasks.getByRole("combobox",{name:/Priorität/}).selectOption(priority);
    await tasks.getByRole("button",{name:`${kind} speichern`}).click();
  };
  await create("Aufgabe","Fütterung vorbereiten","2026-11-22T11:00","normal");
  await create("Termin","Tierarztbesuch","2026-11-23T15:30","hoch");
  await create("Aufgabe","Sicherung kontrollieren","2026-11-24T09:00","kritisch");
  const green=calendar.getByRole("button",{name:/22. November/});
  const yellow=calendar.getByRole("button",{name:/23. November/});
  const red=calendar.getByRole("button",{name:/24. November/});
  await expect(green).toHaveClass(/is-normal/);
  await expect(yellow).toHaveClass(/is-high/);
  await expect(red).toHaveClass(/is-critical/);
  await yellow.hover();
  const preview=page.getByRole("tooltip");
  await expect(preview).toHaveCount(0);
  await page.clock.runFor(900);
  await expect(preview).toHaveCount(0);
  await page.clock.runFor(700);
  await expect(preview).toContainText("Tierarztbesuch");
  await expect(preview).toContainText("Termin · 15:30");
  const connected=await page.evaluate(()=>{
    const calendar=document.querySelector(".workspace-mini")!.getBoundingClientRect();
    const box=document.querySelector(".workspace-calendar-preview")!.getBoundingClientRect();
    const path=document.querySelector(".workspace-calendar-leader path")!.getAttribute("d")!;
    const coords=path.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
    return {calendarRight:calendar.right,boxLeft:box.left,boxTop:box.top,boxBottom:box.bottom,lineEndX:coords[2],lineEndY:coords[3]};
  });
  expect(connected.boxLeft-connected.calendarRight).toBeGreaterThanOrEqual(0);
  expect(connected.boxLeft-connected.calendarRight).toBeLessThan(25);
  expect(Math.abs(connected.lineEndX-connected.boxLeft)).toBeLessThan(2);
  expect(connected.lineEndY).toBeGreaterThanOrEqual(connected.boxTop);
  expect(connected.lineEndY).toBeLessThanOrEqual(connected.boxBottom);
  await green.focus();
  await expect(preview).toContainText("Fütterung vorbereiten");
  await calendar.getByRole("button",{name:/25. November/}).hover();
  await expect(preview).toHaveCount(0);
  await page.clock.runFor(1500);
  await expect(preview).toContainText("Keine Aufgaben und Termine");
});

test("approved sentinels read and answer internal messages",async({page})=>{
  const calls=await setup(page,"sentinel");
  await page.goto("/workspace/messages");
  await expect(page.getByRole("heading",{name:"Nachrichten",level:1})).toBeVisible();
  await page.getByRole("button",{name:/Amt Test/}).click();
  const thread=page.getByRole("region",{name:"Nachrichtenverlauf"});
  await expect(thread.getByText("Bitte um Rückmeldung zur Aufnahme des Tieres.")).toBeVisible();
  await expect.poll(()=>calls.some(cell=>cell.path==="messages"&&cell.method==="PATCH")).toBeTruthy();
  await page.getByLabel("Nachricht",{exact:true}).fill("Rückmeldung ist unterwegs.");
  await page.getByRole("button",{name:"Nachricht senden"}).click();
  await expect(thread.getByText("Rückmeldung ist unterwegs.")).toBeVisible();
  await expect.poll(()=>calls.find(cell=>cell.path==="messages"&&cell.method==="POST")?.body).toMatchObject({sender_id:"user_test",recipient_id:"authority-1",body:"Rückmeldung ist unterwegs."});
});
