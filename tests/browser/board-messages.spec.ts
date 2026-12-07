import { test, expect } from "@playwright/test";
import { phaseWards, setup } from "./fixtures";

test("sidebar board replaces the global KPI strip and shows message and task counts", async ({
  page,
}) => {
  await setup(page, "sentinel", "", [], [], phaseWards);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  const board = page.getByRole("region", { name: "Meldungen und Termine" });
  await expect(board).toBeVisible();
  await expect(page.locator(".wb-operating-line")).toHaveCount(0);
  await expect(page.getByText("Tiere im Zugriff")).toHaveCount(0);
  await expect(
    page
      .getByRole("navigation", { name: "Arbeitsbereiche" })
      .getByRole("link", { name: "Nachrichten" }),
  ).toBeVisible();
  await expect(board.getByRole("link", { name: /Nachrichten/ })).toContainText("1");
  await expect(board.locator(".workspace-board-link").filter({ hasText: "Aufgaben offen" })).toContainText("2");
  await expect(page.locator(".day-signals")).toContainText("kritisches Tier");
  await expect(page.locator(".day-signals")).not.toContainText("kritische Tiere");
  await expect(board.getByRole("link", { name: /Aufgaben offen/ })).toHaveCount(0);
  await expect(board.getByRole("link", { name: /Heute & demnächst/ })).toHaveCount(0);
  await expect(board.getByLabel(/Kalender/)).toBeVisible();
});

test("calendar colors open tasks and appointments and previews their details", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-11-20T10:00:00+01:00") });
  await setup(page, "einrichtung");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  const tasks = page.getByRole("region", { name: "Aufgabenliste" });
  const calendar = page.getByLabel(/Kalender November 2026/);
  const create = async (
    kind: "Aufgabe" | "Termin",
    title: string,
    date: string,
    priority: string,
  ) => {
    await tasks.getByRole("button", { name: kind, exact: true }).click();
    await tasks.getByLabel(`${kind} *`, { exact: true }).fill(title);
    await tasks
      .getByLabel(kind === "Termin" ? "Termin am *" : "Fällig am *", { exact: true })
      .fill(date);
    await tasks.getByRole("combobox", { name: /Priorität/ }).selectOption(priority);
    await tasks.getByRole("button", { name: `${kind} speichern` }).click();
  };
  await create("Aufgabe", "Fütterung vorbereiten", "2026-11-22T11:00", "normal");
  await create("Termin", "Tierarztbesuch", "2026-11-23T15:30", "hoch");
  await create("Aufgabe", "Sicherung kontrollieren", "2026-11-24T09:00", "kritisch");
  const green = calendar.getByRole("button", { name: /22. November/ });
  const yellow = calendar.getByRole("button", { name: /23. November/ });
  const red = calendar.getByRole("button", { name: /24. November/ });
  await expect(green).toHaveClass(/is-normal/);
  await expect(yellow).toHaveClass(/is-high/);
  await expect(red).toHaveClass(/is-critical/);
  await yellow.hover();
  const preview = page.getByRole("tooltip");
  await expect(preview).toHaveCount(0);
  await page.clock.runFor(300);
  await expect(preview).toHaveCount(0);
  await page.clock.runFor(200);
  await expect(preview).toContainText("Tierarztbesuch");
  await expect(preview).toContainText("Termin · 15:30");
  const connected = await page.evaluate(() => {
    const calendar = document.querySelector(".workspace-mini")!.getBoundingClientRect();
    const box = document.querySelector(".workspace-calendar-preview")!.getBoundingClientRect();
    const path = document.querySelector(".workspace-calendar-leader path")!.getAttribute("d")!;
    const coords = path.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
    return {
      calendarRight: calendar.right,
      boxLeft: box.left,
      boxTop: box.top,
      boxBottom: box.bottom,
      lineEndX: coords[2],
      lineEndY: coords[3],
    };
  });
  expect(connected.boxLeft - connected.calendarRight).toBeGreaterThanOrEqual(0);
  expect(connected.boxLeft - connected.calendarRight).toBeLessThan(25);
  expect(Math.abs(connected.lineEndX - connected.boxLeft)).toBeLessThan(2);
  expect(connected.lineEndY).toBeGreaterThanOrEqual(connected.boxTop);
  expect(connected.lineEndY).toBeLessThanOrEqual(connected.boxBottom);
  await green.focus();
  await expect(preview).toContainText("Fütterung vorbereiten");
  await calendar.getByRole("button", { name: /25. November/ }).hover();
  await expect(preview).toHaveCount(0);
  await page.clock.runFor(1500);
  await expect(preview).toContainText("Keine Aufgaben und Termine");
});

test("approved sentinels read and answer internal messages", async ({ page }) => {
  const calls = await setup(page, "sentinel");
  await page.goto("/workspace/messages");
  await expect(page.getByRole("heading", { name: "Nachrichten", level: 1 })).toBeVisible();
  await page.getByRole("button", { name: /Amt Test/ }).click();
  const thread = page.getByRole("region", { name: "Nachrichtenverlauf" });
  await expect(thread.getByText("Bitte um Rückmeldung zur Aufnahme des Tieres.")).toBeVisible();
  await expect
    .poll(() => calls.some((cell) => cell.path === "messages" && cell.method === "PATCH"))
    .toBeTruthy();
  await page.getByLabel("Nachricht", { exact: true }).fill("Rückmeldung ist unterwegs.");
  await page.getByRole("button", { name: "Nachricht senden" }).click();
  await expect(thread.getByText("Rückmeldung ist unterwegs.")).toBeVisible();
  await expect
    .poll(() => calls.find((cell) => cell.path === "messages" && cell.method === "POST")?.body)
    .toMatchObject({
      sender_id: "user_test",
      recipient_id: "authority-1",
      body: "Rückmeldung ist unterwegs.",
    });
});
