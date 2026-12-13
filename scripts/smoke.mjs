import { chromium, expect } from "@playwright/test";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";

await mkdir("test-results", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
  locale: "es-ES",
  viewport: { width: 1500, height: 980 },
  acceptDownloads: true,
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
const baseURL = process.env.RAICES_TEST_URL || "http://127.0.0.1:5173";
await page.goto(baseURL);
await page
  .getByRole("heading", { name: "Familia Rivera", exact: true })
  .waitFor();
await page.locator(".person-card").first().waitFor();
await page.screenshot({ path: "test-results/desktop.png" });
console.log(
  "Initial desktop:",
  await page.locator(".person-card").count(),
  "people.",
);
await page.locator(".person-card").filter({ hasText: "Mateo" }).click();
await page.getByRole("complementary", { name: "Ficha de persona" }).waitFor();
await page.getByLabel("Apodo", { exact: true }).fill("Teo");
await page
  .locator('.person-editor input[type="file"]')
  .setInputFiles("public/icon.png");
await page.locator(".editor-identity .avatar img").waitFor();
const expectedPhoto = await page
  .locator(".editor-identity .avatar img")
  .getAttribute("src");
await page.getByRole("tab", { name: "Historia", exact: true }).click();
await page
  .getByLabel("Historia y recuerdos")
  .fill("Un recuerdo guardado durante la prueba.");
await page.getByRole("button", { name: "Cerrar ficha", exact: true }).click();
await page.getByText("Guardado localmente", { exact: true }).waitFor();
await page.reload();
await page.locator(".person-card").filter({ hasText: "Mateo" }).click();
assert.equal(
  await page.getByLabel("Apodo", { exact: true }).inputValue(),
  "Teo",
);
assert.equal(
  await page.locator(".editor-identity .avatar img").getAttribute("src"),
  expectedPhoto,
);
await page.getByRole("tab", { name: "Historia", exact: true }).click();
assert.equal(
  await page.getByLabel("Historia y recuerdos").inputValue(),
  "Un recuerdo guardado durante la prueba.",
);
console.log("Live edits persisted after reload.");
await page.getByRole("button", { name: "Cerrar ficha", exact: true }).click();
await page
  .getByRole("button", { name: "Añadir persona", exact: true })
  .last()
  .click();
const modal = page.getByRole("dialog");
await modal.getByLabel("Nombre", { exact: false }).first().fill("Emma");
await modal.getByLabel("Primer apellido", { exact: true }).fill("Rivera");
await modal.getByRole("button", { name: "Añadir al árbol" }).click();
await page.getByRole("heading", { name: "Emma Rivera", exact: true }).waitFor();
await page.getByRole("button", { name: "Cerrar ficha", exact: true }).click();
assert.equal(await page.locator(".person-card").count(), 15);
const [download] = await Promise.all([
  page.waitForEvent("download"),
  page.getByRole("button", { name: /Exportar copia ZIP/ }).click(),
]);
await download.saveAs("test-results/roundtrip.zip");
console.log("ZIP exported:", download.suggestedFilename());
await page
  .locator("input[type=file]")
  .first()
  .setInputFiles("test-results/roundtrip.zip");
await page
  .getByRole("button", { name: "Restaurar árbol", exact: true })
  .click();
await page.getByText("Árbol importado.", { exact: true }).waitFor();
assert.equal(await page.locator(".person-card").count(), 15);
console.log("ZIP restored through UI.");
const workbook = ".private/reference.xlsx";
if (existsSync(workbook)) {
  await page.locator("input[type=file]").first().setInputFiles(workbook);
  await page.getByRole("dialog").getByText(/69 personas/).waitFor();
  await page.getByRole("button", { name: "Importar árbol", exact: true }).click();
  await expect(page.locator(".person-card")).toHaveCount(77);
  console.log("Workbook imported: 77 records including 8 placeholders.");
}
const searchName = await page
  .locator(".person-card:not(.placeholder)")
  .first()
  .getAttribute("aria-label");
assert.ok(searchName);
await page
  .getByRole("complementary")
  .first()
  .getByRole("button", { name: "Personas", exact: false })
  .click();
await page.getByLabel("Buscar en la familia").fill(searchName);
await expect(page.locator(".people-item")).toHaveCount(1);
assert.equal(await page.locator(".people-name strong").innerText(), searchName);
await page.getByLabel("Buscar en la familia").fill("");
await page
  .getByRole("button", { name: "Árbol familiar", exact: false })
  .first()
  .click();
await page.screenshot({ path: "test-results/imported-desktop.png" });
const mobile = await browser.newContext({
  locale: "es-ES",
  viewport: { width: 393, height: 852 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 1,
});
const mobilePage = await mobile.newPage();
mobilePage.on("pageerror", (error) => errors.push(error.message));
await mobilePage.goto(baseURL);
await mobilePage.locator(".person-card").first().waitFor();
await expect(mobilePage.locator(".canvas-controls span")).toHaveText(
  /^(4[5-9]|[56]\d|70)%$/,
);
await mobilePage.screenshot({ path: "test-results/mobile.png" });
assert.equal(
  await mobilePage.evaluate(
    () => document.documentElement.scrollWidth <= innerWidth,
  ),
  true,
);
await mobilePage.getByLabel("Buscar en la familia").fill("Mateo");
await mobilePage.getByLabel("Buscar en la familia").press("Enter");
await mobilePage
  .getByRole("complementary", { name: "Ficha de persona" })
  .waitFor();
await mobilePage.screenshot({ path: "test-results/mobile-editor.png" });
await mobilePage
  .getByRole("button", { name: "Cerrar ficha", exact: true })
  .click();
await mobilePage
  .locator('input[type="file"]')
  .first()
  .setInputFiles("test-results/roundtrip.zip");
await mobilePage
  .getByRole("dialog")
  .getByText(/1 fotografías/)
  .waitFor();
await mobilePage
  .getByRole("button", { name: "Restaurar árbol", exact: true })
  .click();
await expect(mobilePage.locator(".person-card")).toHaveCount(15);
await mobilePage.getByLabel("Buscar en la familia").fill("Mateo");
await mobilePage.getByLabel("Buscar en la familia").press("Enter");
assert.equal(
  await mobilePage.getByLabel("Apodo", { exact: true }).inputValue(),
  "Teo",
);
assert.equal(
  await mobilePage.locator(".editor-identity .avatar img").getAttribute("src"),
  expectedPhoto,
);
await mobilePage.getByRole("tab", { name: "Historia", exact: true }).click();
assert.equal(
  await mobilePage.getByLabel("Historia y recuerdos").inputValue(),
  "Un recuerdo guardado durante la prueba.",
);
await mobilePage
  .getByRole("button", { name: "Cerrar ficha", exact: true })
  .click();
console.log(
  "Independent mobile device restored all records, photograph and notes from desktop ZIP.",
);
await mobilePage.getByRole("button", { name: "Abrir menú" }).click();
await mobilePage.getByRole("button", { name: /Exportar copia ZIP/ }).waitFor();
assert.deepEqual(errors, [], `Browser errors: ${errors.join("\n")}`);
console.log("Mobile layout, editor, menu verified. No browser errors.");
await browser.close();
