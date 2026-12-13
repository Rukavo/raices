import { chromium, expect } from "@playwright/test";
import { mkdir, readFile } from "node:fs/promises";
import JSZip from "jszip";
import assert from "node:assert/strict";

await mkdir("test-results", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
  locale: "es-ES",
  viewport: { width: 1500, height: 980 },
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
const base = process.env.RAICES_TEST_URL || "http://127.0.0.1:4173";
try {
  await page.goto(base);
  await page.locator(".person-card").first().waitFor();
  await page.getByLabel("Buscar en la familia").fill("Mateo");
  await page.getByLabel("Buscar en la familia").press("Enter");
  await page.getByRole("button", { name: "Explorar su rama" }).click();
  await expect(
    page.locator('.react-flow__node[data-id="clara"]'),
  ).toBeAttached();
  await expect(
    page.locator('.react-flow__node[data-id="olivia"]'),
  ).toBeAttached();
  await expect(page.locator('.react-flow__node[data-id="lucia"]')).toHaveCount(
    0,
  );
  await expect(page.locator(".person-card")).toHaveCount(11);
  await page.getByRole("button", { name: "Ver todo el árbol" }).click();
  await expect(page.locator(".person-card")).toHaveCount(14);
  await page.getByLabel("Buscar en la familia").fill("");
  console.log(
    "Branch exploration includes siblings while retaining ancestors, descendants and partners.",
  );
  const families = page.locator(".react-flow__edge-family");
  await expect(families).toHaveCount(5);
  const selector = page.getByLabel("Filtrar conexiones por familia");
  const familyId = await selector
    .locator("option")
    .nth(1)
    .getAttribute("value");
  await selector.selectOption(familyId);
  await expect(families).toHaveCount(1);
  await expect(page.locator(".person-card")).toHaveCount(4);
  await page.getByRole("button", { name: /Resaltar familia/ }).click();
  await expect(families).toHaveCount(5);
  await page
    .getByRole("button", { name: "Añadir persona", exact: true })
    .last()
    .click();
  const modal = page.getByRole("dialog");
  await modal.getByLabel("Nombre", { exact: false }).first().fill("Emma");
  await modal.getByLabel("Primer apellido", { exact: true }).fill("Rivera");
  await modal.getByLabel("Relación", { exact: true }).selectOption("sibling");
  await modal
    .getByLabel("Persona de referencia", { exact: true })
    .selectOption("antonio");
  await expect(
    modal.getByRole("button", { name: "Añadir al árbol" }),
  ).toBeDisabled();
  await expect(modal.getByRole("status")).toContainText(
    "no tiene progenitores registrados",
  );
  await modal
    .getByLabel("Persona de referencia", { exact: true })
    .selectOption("mateo");
  await expect(modal.getByRole("status")).toContainText("Javier Rivera Vidal");
  await expect(modal.getByRole("status")).toContainText("Isabel López Ruiz");
  await modal.getByRole("button", { name: "Añadir al árbol" }).click();
  await page
    .getByRole("heading", { name: "Emma Rivera", exact: true })
    .waitFor();
  await page.getByRole("tab", { name: "Familia", exact: true }).click();
  await expect(page.getByLabel("Progenitor 1", { exact: true })).toHaveValue(
    "javier",
  );
  await expect(page.getByLabel("Progenitor 2", { exact: true })).toHaveValue(
    "isabel",
  );
  await page.getByRole("button", { name: "Cerrar ficha", exact: true }).click();
  await expect(page.locator(".person-card")).toHaveCount(15);
  await expect(families).toHaveCount(5);
  console.log(
    "Sibling UI: same progenitors, reused family bus, missing-parent guard verified.",
  );
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles(".private/reference.xlsx");
  await page
    .getByRole("button", { name: "Importar árbol", exact: true })
    .click();
  await expect(page.locator(".person-card")).toHaveCount(77);
  await expect(selector).toBeVisible();
  await page.getByText("85%", { exact: true }).waitFor();
  await page.screenshot({ path: "test-results/improved-families.png" });
  await selector.selectOption(JSON.stringify(["CSC01", "ERA01"]));
  await expect(families).toHaveCount(1);
  await expect(page.locator(".react-flow__edge-partnership")).toHaveCount(1);
  await expect
    .poll(() => page.locator(".person-card").count())
    .toBeLessThan(77);
  await expect(
    page.locator('.family-marker[aria-pressed="true"]'),
  ).toBeInViewport();
  await page.screenshot({ path: "test-results/focused-family.png" });
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: /Exportar copia ZIP/ }).click(),
  ]);
  await download.saveAs("test-results/focused-complete-tree.zip");
  const backup = await JSZip.loadAsync(
    await readFile("test-results/focused-complete-tree.zip"),
  );
  const manifest = JSON.parse(
    await backup.file("manifest.json").async("string"),
  );
  assert.equal(manifest.tree.people.length, 77);
  console.log(
    "Focused view exports the complete tree, including people outside the current family.",
  );
  await selector.selectOption("");
  await expect.poll(() => families.count()).toBeGreaterThan(10);
  const mobile = await browser.newContext({
    locale: "es-ES",
    viewport: { width: 393, height: 852 },
    isMobile: true,
    hasTouch: true,
  });
  const small = await mobile.newPage();
  small.on("pageerror", (e) => errors.push(e.message));
  await small.goto(base);
  await small.locator(".person-card").first().waitFor();
  // The initial zoom adapts to the number of rows in the mobile toolbar.
  await expect(small.locator(".canvas-controls span")).toHaveText(
    /^(4[5-9]|[56]\d|70)%$/,
  );
  const smallSelector = small.getByLabel("Filtrar conexiones por familia");
  await smallSelector.selectOption(familyId);
  await expect(small.locator(".react-flow__edge-family")).toHaveCount(1);
  assert.ok(
    await small.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await small.screenshot({ path: "test-results/focused-family-mobile.png" });
  assert.deepEqual(errors, []);
  console.log(
    "Family routing and focus verified on desktop, source workbook and mobile.",
  );
} finally {
  await browser.close();
}
