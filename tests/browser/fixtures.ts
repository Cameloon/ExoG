import type { Locator, Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import JSZip from "jszip";

/** Open a Radix select trigger and pick the option by its visible label. */
export async function chooseOption(trigger: Locator, name: string | RegExp) {
  await trigger.click();
  await trigger.page().getByRole("option", { name }).click();
}

export const ward = {
  id: "20000000-0000-0000-0000-000000000001",
  owner_id: "user_test",
  shelter_id: "shelter-1",
  case_code: "WARD-TEST",
  common_name: "Test-Bartagame",
  scientific_name: "Pogona vitticeps",
  cites_listing: "II",
  intake_type: "confiscated",
  origin_context: "",
  age_estimate: "3 Jahre",
  sex: "unbekannt",
  size_estimate: "",
  region: "Berlin",
  status: "available",
  urgency: "critical",
  images: [],
  background: "Testtier in Pflege",
  care_requirements: "Wärme",
  space_requirements: "Terrarium",
  placement_type: "pflegestelle",
  legal_custody: true,
  quarantine_status: "unknown",
  quarantine_until: null,
  lab_report_path: null,
  created_at: "2026-11-01T12:00:00Z",
};

const app = {
  id: "app-1",
  case_id: "ST-TEST",
  user_id: "user_test",
  full_name: "Test Person",
  email: "test@example.test",
  region: "Berlin",
  status: "approved",
  kyc_status: "verified",
  tier: "S4",
  capacity: JSON.stringify({ desert: 2 }),
  experience_years: 3,
  species_focus: "Agamen",
  motivation: "Pflege",
  pledge_data: {},
  created_at: "2026-11-01T12:00:00Z",
};

const shelter = {
  id: "shelter-1",
  owner_id: "user_test",
  name: "Test-Einrichtung",
  kind: "shelter",
  region: "Berlin",
  lat: 52.52,
  lng: 13.405,
  created_at: "2026-11-01T12:00:00Z",
};

export const phaseWards = [
  {
    ...ward,
    id: "20000000-0000-0000-0000-000000000002",
    case_code: "WARD-REVIEW",
    common_name: "Test-Chamäleon",
    status: "under_review",
    urgency: "high",
  },
  {
    ...ward,
    id: "20000000-0000-0000-0000-000000000003",
    case_code: "WARD-PLACED",
    common_name: "Test-Leguan",
    status: "placed",
    urgency: "standard",
  },
  {
    ...ward,
    id: "20000000-0000-0000-0000-000000000004",
    case_code: "WARD-CLOSED",
    common_name: "Test-Agame",
    status: "withdrawn",
    urgency: "standard",
  },
];

export const transferredWard = {
  ...ward,
  id: "20000000-0000-0000-0000-000000000005",
  owner_id: "sentinel_other",
  case_code: "WARD-MATCHED",
  common_name: "Test-zugeordnetes Tier",
  status: "placed",
  urgency: "standard",
};

export async function setup(
  page: Page,
  role: string,
  fail = "",
  profileEnclosures: unknown[] = [],
  incomingRequests: unknown[] = [],
  extraWards: unknown[] = [],
  region = "Berlin",
) {
  await page.addInitScript(
    ({ role, region }) => {
      localStorage.setItem("test-role", role);
      localStorage.setItem("test-expert", "true");
      localStorage.setItem("test-region", region);
    },
    { role, region },
  );
  const calls: { path: string; method: string; body: unknown }[] = [];
  let storedWard = { ...ward };
  let storedAssignmentRequests = incomingRequests as Record<string, unknown>[];
  const storedDocs: Record<string, unknown>[] = [];
  let storedMessages: Record<string, unknown>[] = [
    {
      id: "message-1",
      sender_id: "authority-1",
      recipient_id: "user_test",
      body: "Bitte um Rückmeldung zur Aufnahme des Tieres.",
      read_at: null,
      created_at: "2026-11-19T09:00:00Z",
    },
  ];
  let storedDuties: Record<string, unknown>[] = [
    {
      id: "duty-test",
      case_code: "WARD-TEST",
      title: "Klimaprotokoll erfassen",
      category: "Klima",
      priority: "hoch",
      due_at: "2026-11-19T20:00:00Z",
      done: false,
    },
    {
      id: "duty-later",
      case_code: "WARD-TEST",
      title: "Vet-Telefonat · Statusupdate Kobra",
      category: "Medizin",
      priority: "hoch",
      due_at: "2026-11-21T14:00:00Z",
      done: false,
    },
  ];
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.hostname === "127.0.0.1") return route.continue();
    if (url.hostname === "photon.komoot.io") {
      const coordinates = url.searchParams.get("q")?.includes("14467")
        ? [13.065, 52.4]
        : [13.405, 52.52];
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ features: [{ geometry: { coordinates } }] }),
      });
    }
    // No test can reach a real account, database, email provider or map service.
    if (url.hostname !== "ux-fixture.supabase.co") return route.abort();
    const path = url.pathname.split("/").at(-1)!;
    let body: Record<string, unknown> | null = null;
    try {
      body = request.postDataJSON();
    } catch {
      /* binary upload */
    }
    calls.push({ path, method: request.method(), body });
    if (request.method() === "OPTIONS")
      return route.fulfill({
        status: 200,
        headers: {
          "access-control-allow-origin": "*",
          "access-control-allow-headers": "*",
          "access-control-allow-methods": "*",
        },
      });
    const headers: Record<string, string> = {
      "access-control-allow-origin": "*",
      "access-control-expose-headers": "Content-Range",
      "content-type": "application/json",
    };
    if (request.method() === "HEAD") {
      const count =
        (path === "sentinel_applications" && role === "admin") ||
        (path === "ward_listings" && role === "sentinel")
          ? 1
          : path === "messages"
            ? storedMessages.filter((row) => row.recipient_id === "user_test" && !row.read_at)
                .length
            : 0;
      headers["content-range"] = count ? `0-${count - 1}/${count}` : "*/0";
    }
    if (path === fail || `${path}:${request.method()}` === fail)
      return route.fulfill({
        status: fail.includes(":") ? 400 : 503,
        headers,
        body: JSON.stringify({ message: "Test outage" }),
      });
    if (url.pathname.endsWith("/rpc/respond_authority_ward_assignment_request")) {
      storedAssignmentRequests = storedAssignmentRequests.filter((item) => item.id !== body?.p_id);
      return route.fulfill({
        status: 200,
        headers,
        body: JSON.stringify(body?.p_accept ? "accepted" : "declined"),
      });
    }
    if (url.pathname.endsWith("/rpc/create_case_file"))
      return route.fulfill({ status: 200, headers, body: JSON.stringify("case-file-test") });
    if (url.pathname.endsWith("/rpc/archive_document")) {
      const input = (body ?? {}) as Record<string, unknown>;
      const previous = input.p_supersedes_id
        ? storedDocs.find((row) => row.id === input.p_supersedes_id)
        : undefined;
      const row = {
        id: `doc-${storedDocs.length + 1}`,
        root_id: previous?.root_id ?? `root-${storedDocs.length + 1}`,
        owner_id: "user_test",
        template_id: input.p_template_id,
        title: input.p_title,
        scope: input.p_scope,
        status: input.p_status,
        version: previous ? Number(previous.version) + 1 : 1,
        ward_id: input.p_ward_id ?? null,
        case_file_id: input.p_case_file_id ?? null,
        animal_ids: input.p_animal_ids ?? [],
        reference: input.p_reference ?? null,
        recipient: input.p_recipient ?? null,
        legal_basis: input.p_legal_basis ?? null,
        data: input.p_data ?? {},
        supersedes_id: input.p_supersedes_id ?? null,
        created_at: new Date().toISOString(),
      };
      storedDocs.push(row);
      return route.fulfill({ status: 200, headers, body: JSON.stringify(row.id) });
    }
    if (url.pathname.endsWith("/rpc/match_ward_interest")) {
      return route.fulfill({ status: 200, headers, body: JSON.stringify(null) });
    }
    if (url.pathname.includes("/storage/v1/object/sign/") && request.method() === "POST")
      return route.fulfill({
        status: 200,
        headers,
        body: JSON.stringify(
          ((body?.paths ?? []) as string[]).map((path) => ({
            path,
            signedURL: `/object/sign/ward-images/${path}?token=test`,
            error: null,
          })),
        ),
      });
    if (url.pathname.includes("/storage/v1/object/") && request.method() === "POST")
      return route.fulfill({
        status: 200,
        headers,
        body: JSON.stringify({ Key: url.pathname.split("/object/")[1] }),
      });
    if (url.pathname.includes("/storage/v1/object/") && request.method() === "GET")
      return route.fulfill({
        status: 200,
        contentType: "image/png",
        body: Buffer.from(
          "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=",
          "base64",
        ),
      });
    let data: unknown[] =
      (
        {
          ward_listings: [storedWard, ...extraWards],
          document_archive: storedDocs,
          case_files: [
            {
              id: "case-file-test",
              owner_id: "user_test",
              reference: "F-TEST",
              title: "Gemeinsame Sicherstellung",
              authority_name: "Amt Test",
              authority_reference: null,
              event_date: null,
              event_location: null,
              shared_origin: "Gemeinsamer Fundort",
              notes: null,
              created_at: "2026-11-19T12:00:00Z",
            },
          ],
          case_file_wards: [],
          authority_ward_assignment_requests: storedAssignmentRequests,
          messages: storedMessages,
          list_message_contacts: [
            {
              user_id: "authority-1",
              display_name: "Amt Test",
              role: "behoerde",
              region: "Berlin",
            },
            {
              user_id: "other",
              display_name: "Sentinel Potsdam",
              role: "sentinel",
              region: "Brandenburg",
            },
          ],
          duties: storedDuties,
          care_logs: [
            {
              id: "log-test-1",
              ward_id: ward.id,
              author_name: "Test Person",
              type: "Beobachtung",
              note: "Tier aktiv, Temperatur im Zielbereich.",
              rationale: "Verhalten ruhig und Futteraufnahme dokumentiert.",
              metrics: { tempC: 27.5, humidity: 65, behavior: "ruhig" },
              hash: "test-chain-001",
              created_at: "2026-11-18T09:30:00Z",
            },
          ],
          cites_species: [
            { full_name: "Python regius", current_listing: "II" },
            { full_name: "Testudo hermanni", current_listing: "II" },
          ],
          sentinel_applications: [{ ...app, status: role === "user" ? "pending" : "approved" }],
          profiles: [
            { id: "user_test", display_name: "Test Person", enclosures: profileEnclosures },
          ],
          shelters: [shelter],
          shelter_directory: [shelter],
          shelter_contacts: [],
          list_sentinels: [
            { ...app, pledge_data: { questionnaire: { zip: "10115", city: "Berlin" } } },
            {
              ...app,
              user_id: "other",
              full_name: "Sentinel Potsdam",
              region: "Brandenburg",
              pledge_data: { questionnaire: { zip: "14467", city: "Potsdam" } },
            },
          ],
          sentinel_region_counts: [
            { region: "Berlin", total: 1 },
            { region: "Bayern", total: 1 },
          ],
          identification_requests: [
            {
              id: "request-1",
              common_name: "Unbekannte Agame",
              photos: [],
              description: "Bitte bestimmen",
              created_at: "2026-11-01T12:00:00Z",
              status: "open",
            },
          ],
          ward_interest: [
            {
              id: "interest-incoming",
              ward_id: ward.id,
              applicant_id: "other",
              message: "Übernahme durch meine Pflegestelle möglich.",
              consultation_requested: true,
              status: "open",
              created_at: "2026-11-10T09:00:00Z",
              ward: { common_name: ward.common_name, case_code: ward.case_code },
            },
            {
              id: "interest-mine",
              ward_id: "20000000-0000-0000-0000-000000000002",
              applicant_id: "user_test",
              message: "Ich kann das Chamäleon übernehmen.",
              consultation_requested: false,
              status: "open",
              created_at: "2026-11-11T09:00:00Z",
              ward: { common_name: "Test-Chamäleon", case_code: "WARD-REVIEW" },
            },
          ],
        } as Record<string, unknown[]>
      )[path] ?? [];
    if (path === "ward_listings") {
      const ownerId = url.searchParams.get("owner_id")?.replace(/^eq\./, "");
      const shelterId = url.searchParams.get("shelter_id")?.replace(/^eq\./, "");
      const statusIn = url.searchParams.get("status");
      if (ownerId) data = data.filter((row) => (row as { owner_id?: string }).owner_id === ownerId);
      if (shelterId)
        data = data.filter((row) => (row as { shelter_id?: string }).shelter_id === shelterId);
      if (statusIn?.startsWith("in.")) {
        const allowed = statusIn.slice(3).replace(/[()"]/g, "").split(",");
        data = data.filter((row) => allowed.includes((row as { status?: string }).status ?? ""));
      }
    }
    if (path === "ward_interest") {
      const applicantId = url.searchParams.get("applicant_id")?.replace(/^eq\./, "");
      if (applicantId)
        data = data.filter(
          (row) => (row as { applicant_id?: string }).applicant_id === applicantId,
        );
    }
    if (path === "care_logs" && url.searchParams.has("ward_id")) {
      const wardId = url.searchParams.get("ward_id")?.replace(/^eq\./, "");
      data = data.filter((row) => (row as { ward_id?: string }).ward_id === wardId);
    }
    if (
      path === "sentinel_applications" &&
      url.searchParams.get("status") === "eq.pending" &&
      role !== "user"
    )
      data = [{ ...app, status: "pending" }];
    if (path === "messages" && request.method() === "POST") {
      const row = {
        id: `message-${storedMessages.length + 1}`,
        read_at: null,
        created_at: new Date().toISOString(),
        ...body,
      };
      storedMessages = [...storedMessages, row];
      data = [row];
    } else if (path === "duties" && request.method() === "POST") {
      const row = {
        id: `duty-${storedDuties.length + 1}`,
        done: false,
        created_at: new Date().toISOString(),
        ...body,
      };
      storedDuties = [row, ...storedDuties];
      data = [row];
    } else if (
      request.method() !== "GET" &&
      request.method() !== "HEAD" &&
      !url.pathname.includes("/rpc/")
    )
      data = [{ id: "saved", ...body }];
    // An insert returns a fresh row; only an update merges into the stored ward.
    if (path === "ward_listings" && request.method() === "POST") {
      const row = {
        id: `ward-${extraWards.length + 2}`,
        created_at: new Date().toISOString(),
        ...body,
      };
      extraWards.push(row);
      data = [row];
    } else if (path === "ward_listings" && request.method() === "PATCH") {
      storedWard = { ...storedWard, ...body };
      data = [storedWard];
    }
    const singular = request.headers().accept?.includes("vnd.pgrst.object");
    return route.fulfill({
      status: 200,
      headers,
      body: JSON.stringify(singular ? (data[0] ?? null) : data),
    });
  });
  return calls;
}

export async function downloadedJson(page: Page, click: () => Promise<void>) {
  const download = page.waitForEvent("download");
  await click();
  const file = await download;
  const zip = await JSZip.loadAsync(await readFile((await file.path())!));
  const entry = Object.values(zip.files).find((item) => item.name.endsWith(".json"))!;
  return { json: JSON.parse(await entry.async("string")), zip };
}
