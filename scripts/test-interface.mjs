import { chromium, expect } from "@playwright/test";
import { mkdir, readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import JSZip from "jszip";

await mkdir("test-results", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const base = process.env.RAICES_TEST_URL || "http://127.0.0.1:4173";
const errors = [];
const saved = (p) =>
  p.getByText("Guardado localmente", { exact: true }).waitFor();
const collection = async (p) => {
  await p.getByRole("button", { name: "Abrir colección de árboles" }).click();
  await expect(p.locator(".collection-item").first()).toBeVisible();
};
const records = (p) =>
  p.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open("raices-local");
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result,
            tx = db.transaction(["trees", "tree-index"], "readonly");
          const data = tx.objectStore("trees").getAll(),
            index = tx.objectStore("tree-index").getAll(),
            active = tx.objectStore("trees").get("current");
          tx.oncomplete = () => {
            db.close();
            resolve({
              trees: data.result.filter((v) => typeof v === "object"),
              index: index.result,
              active: active.result,
            });
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
  );
async function newTree(page, title) {
  await page.getByRole("button", { name: "Nuevo árbol", exact: true }).click();
  await page.getByLabel("Nombre del árbol", { exact: true }).fill(title);
  await page.getByRole("button", { name: "Crear árbol", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: title, exact: true }),
  ).toBeVisible();
  await saved(page);
}
try {
  const context = await browser.newContext({
    locale: "es-ES",
    viewport: { width: 1500, height: 980 },
    acceptDownloads: true,
  });
  context.setDefaultTimeout(10000);
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base);
  await expect(page.locator(".person-card")).toHaveCount(14);
  await saved(page);
  const originalId = (await records(page)).active;
  await newTree(page, "Temporal");
  await page
    .getByRole("button", { name: "Añadir persona", exact: true })
    .last()
    .click();
  await page
    .getByRole("dialog")
    .getByLabel("Nombre", { exact: false })
    .first()
    .fill("Persona temporal");
  await page
    .getByRole("button", { name: "Añadir al árbol", exact: true })
    .click();
  await page.getByRole("button", { name: "Cerrar ficha", exact: true }).click();
  await saved(page);
  const temporaryId = (await records(page)).active;
  await newTree(page, "Segundo árbol");
  const secondId = (await records(page)).active;
  await collection(page);
  await expect(page.locator(".collection-item")).toHaveCount(3);
  await page
    .getByRole("button", { name: "Eliminar Temporal", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Eliminar árbol", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  assert.equal((await records(page)).trees.length, 3);
  await page
    .getByRole("button", { name: "Eliminar Temporal", exact: true })
    .click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page
      .getByRole("dialog")
      .getByRole("button", { name: "Exportar copia ZIP", exact: true })
      .click(),
  ]);
  await download.saveAs("test-results/before-tree-deletion.zip");
  const zip = await JSZip.loadAsync(
    await readFile("test-results/before-tree-deletion.zip"),
  );
  const manifest = JSON.parse(await zip.file("manifest.json").async("string"));
  assert.equal(manifest.tree.id, temporaryId);
  assert.equal(manifest.tree.people.length, 1);
  await page
    .getByRole("button", { name: "Eliminar árbol", exact: true })
    .click();
  await expect(page.locator(".collection-item")).toHaveCount(2);
  let state = await records(page);
  assert.equal(state.active, secondId);
  assert.ok(!state.trees.some((t) => t.id === temporaryId));
  assert.ok(!state.index.some((t) => t.id === temporaryId));
  await expect(
    page.getByRole("button", { name: "Deshacer último cambio", exact: true }),
  ).toBeDisabled();
  console.log(
    "Deleting an inactive tree requires confirmation, allows a prior ZIP backup, and preserves other trees.",
  );
  await page
    .getByRole("button", { name: "Eliminar Segundo árbol", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Eliminar árbol", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Familia Rivera", exact: true }),
  ).toBeVisible();
  await page.waitForTimeout(500);
  await page.reload();
  await expect(page.locator(".person-card")).toHaveCount(14);
  state = await records(page);
  assert.equal(state.active, originalId);
  assert.equal(state.trees.length, 1);
  assert.ok(!state.trees.some((t) => t.id === secondId));
  await collection(page);
  await page
    .getByRole("button", { name: "Eliminar Familia Rivera", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Eliminar árbol", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Mi árbol familiar", exact: true }),
  ).toBeVisible();
  await page.waitForTimeout(500);
  await page.reload();
  await expect(page.locator(".person-card")).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Mi árbol familiar", exact: true }),
  ).toBeVisible();
  state = await records(page);
  assert.equal(state.trees.length, 1);
  assert.equal(state.trees[0].people.length, 0);
  assert.ok(![originalId, secondId, temporaryId].includes(state.active));
  console.log(
    "Deleting the active or last tree selects a safe replacement; autosave, undo and reload do not resurrect it.",
  );
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles("test-results/before-tree-deletion.zip");
  await page
    .getByRole("button", { name: "Restaurar árbol", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Temporal", exact: true }),
  ).toBeVisible();
  await saved(page);
  assert.equal((await records(page)).active, temporaryId);
  console.log(
    "A deliberately restored ZIP can recover a previously deleted tree.",
  );

  const android = await browser.newContext({
    locale: "es-ES",
    viewport: { width: 393, height: 852 },
    screen: { width: 393, height: 852 },
    isMobile: true,
    hasTouch: true,
  });
  android.setDefaultTimeout(10000);
  await android.addInitScript(() => {
    window.testOrientation = "portrait-primary";
    Object.defineProperty(screen.orientation, "type", {
      get: () => window.testOrientation,
    });
    window.CapacitorCustomPlatform = { name: "android" };
    window.feedbackCalls = [];
    window.Capacitor = {
      PluginHeaders: [
        {
          name: "InterfaceHaptics",
          methods: [{ name: "tap", rtype: "promise" }],
        },
      ],
      nativePromise: (plugin, method) => {
        window.feedbackCalls.push({ plugin, method });
        return window.failFeedback
          ? Promise.reject(new Error("Unavailable"))
          : Promise.resolve();
      },
    };
  });
  const small = await android.newPage();
  small.on("pageerror", (e) => errors.push(e.message));
  await small.goto(base);
  await expect(small.locator(".person-card")).toHaveCount(14);
  assert.equal(
    await small.locator("html").getAttribute("data-platform"),
    "android",
  );
  const heading = await small.locator(".page-heading").boundingBox();
  const topbar = await small.locator(".topbar").boundingBox();
  const toolbar = await small.locator(".tree-toolbar").boundingBox();
  const canvas = await small.locator(".content-area").boundingBox();
  assert.ok(heading.height <= 60, `Header too tall: ${heading.height}`);
  assert.ok(topbar.height <= 50);
  assert.ok(toolbar.y >= canvas.y + canvas.height - 1);
  assert.ok(toolbar.y + toolbar.height <= 853);
  assert.ok(canvas.height > 550, `Canvas too short: ${canvas.height}`);
  await expect(small.locator(".tree-stats .unions-stat")).toBeVisible();
  const taps = () => small.evaluate(() => window.feedbackCalls.length);
  let count = await taps();
  await small
    .getByRole("button", { name: "Mostrar minimapa", exact: true })
    .tap();
  await expect.poll(taps).toBe(count + 1);
  await small.waitForTimeout(100);
  count = await taps();
  await small
    .getByRole("button", { name: "Mostrar minimapa", exact: true })
    .evaluate((el) => el.click());
  assert.equal(await taps(), count);
  await small.getByLabel("Buscar en la familia").fill("Mateo");
  const results = await small.locator(".search-results").boundingBox(),
    search = await small.locator(".search-area").boundingBox();
  assert.ok(
    results.y + results.height <= search.y + 1,
    "Search results did not open upwards",
  );
  await small.getByLabel("Buscar en la familia").press("Enter");
  await small.getByRole("button", { name: "Cerrar ficha", exact: true }).tap();
  await small.getByLabel("Buscar en la familia").fill("");
  await small.waitForTimeout(550);
  count = await taps();
  await small.locator('.react-flow__node[data-id="mateo"]').tap();
  await expect(
    small.getByRole("complementary", { name: "Ficha de persona" }),
  ).toBeVisible();
  await expect.poll(taps).toBe(count + 1);
  await small.getByRole("button", { name: "Cerrar ficha", exact: true }).tap();
  await small
    .getByRole("button", { name: "Editar nombre del árbol", exact: true })
    .tap();
  const longTitle =
    "Familia con un nombre muy largo para comprobar el espacio reducido en la cabecera de Android";
  await small.getByLabel("Nombre del árbol", { exact: true }).fill(longTitle);
  await small
    .getByRole("button", { name: "Guardar cambios", exact: true })
    .tap();
  await expect(small.locator("h1")).toHaveAttribute("title", longTitle);
  assert.ok((await small.locator(".page-heading").boundingBox()).height <= 60);
  assert.ok(
    await small.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await expect(
    small
      .locator(".heading-actions")
      .getByRole("button", { name: "Importar", exact: true }),
  ).toBeVisible();
  await expect(
    small
      .locator(".heading-actions")
      .getByRole("button", { name: "Añadir persona", exact: true }),
  ).toBeVisible();
  await small.waitForTimeout(250);
  await small.screenshot({ path: "test-results/android-portrait.png" });
  await small.evaluate(() => {
    window.testOrientation = "landscape-primary";
    window.dispatchEvent(new Event("orientationchange"));
  });
  await small.setViewportSize({ width: 852, height: 393 });
  assert.equal(
    await small.locator("html").getAttribute("data-orientation"),
    "landscape",
  );
  assert.ok(
    (await small.locator(".tree-toolbar").boundingBox()).y <
      (await small.locator(".content-area").boundingBox()).y,
  );
  await small.evaluate(() => {
    window.testOrientation = "portrait-primary";
    window.dispatchEvent(new Event("orientationchange"));
  });
  await small.setViewportSize({ width: 393, height: 500 });
  assert.equal(
    await small.locator("html").getAttribute("data-orientation"),
    "portrait",
  );
  assert.ok(
    (await small.locator(".tree-toolbar").boundingBox()).y >
      (await small.locator(".content-area").boundingBox()).y,
  );
  await small.evaluate(() => {
    window.failFeedback = true;
  });
  await small.waitForTimeout(100);
  await small
    .getByRole("button", { name: "Seleccionar varias personas" })
    .tap();
  await expect(
    small.getByRole("button", { name: "Seleccionar varias personas" }),
  ).toHaveAttribute("aria-pressed", "true");
  assert.ok(
    await small.evaluate(() =>
      window.feedbackCalls.every(
        (call) => call.plugin === "InterfaceHaptics" && call.method === "tap",
      ),
    ),
  );
  assert.deepEqual(errors, []);
  console.log(
    "Android portrait: compact header, bottom stats/search, upward results and orientation/keyboard layout verified.",
  );
  console.log(
    "Android bridge: buttons and person taps invoke one light feedback; synthetic clicks do not, and native failures do not interrupt actions.",
  );
} catch (error) {
  const last = browser
    .contexts()
    .flatMap((c) => c.pages())
    .at(-1);
  if (last)
    await last.screenshot({ path: "test-results/interface-failure.png" });
  throw error;
} finally {
  await browser.close();
}
