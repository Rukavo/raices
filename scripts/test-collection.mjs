import { chromium, expect } from "@playwright/test";
import { mkdir, readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import JSZip from "jszip";

await mkdir("test-results", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const base = process.env.RAICES_TEST_URL || "http://127.0.0.1:4173";
const photo = `data:image/png;base64,${await readFile("public/icon.png", "base64")}`;
const person = (id, name, parents = []) => ({
  id,
  name,
  parents,
  lastName1: "",
  lastName2: "",
  nickname: "",
  gender: "",
  birth: {},
  death: {},
  birthPlace: "",
  birthCountry: "",
  profession: "",
  studies1: "",
  studies2: "",
  stories: "",
  extras: {},
});
const fixture = {
  schemaVersion: 1,
  id: "legacy-source",
  title: "Árbol original",
  description: "Colección de prueba",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  isDemo: false,
  people: [
    person("parent-a", "Eva"),
    person("parent-b", "Luis"),
    {
      ...person("child", "Noa", ["parent-a", "parent-b"]),
      photo,
      stories: "Recuerdo original",
      extras: { document: "Acta familiar" },
    },
    person("outsider", "Mario"),
  ],
  partnerships: [
    {
      id: "parents",
      a: "parent-a",
      b: "parent-b",
      status: "married",
      date: { year: 2000 },
      notes: "Unión original",
    },
  ],
};
const errors = [];
const card = (page, id) => page.locator(`.react-flow__node[data-id="${id}"]`);
const saved = (page) =>
  page.getByText("Guardado localmente", { exact: true }).waitFor();
async function seedLegacy(context) {
  context.setDefaultTimeout(10000);
  await context.route(`${base}/collection-seed.html`, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<html><body>Storage migration test</body></html>",
    }),
  );
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${base}/collection-seed.html`);
  await page.evaluate(
    (tree) =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open("raices-local", 1);
        request.onupgradeneeded = () =>
          request.result.createObjectStore("trees");
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result,
            tx = db.transaction("trees", "readwrite");
          tx.objectStore("trees").put(tree, "current");
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    fixture,
  );
  await page.goto(base);
  await expect(page.locator(".person-card")).toHaveCount(4);
  await saved(page);
  return page;
}
const storage = (page) =>
  page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open("raices-local");
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result,
            tx = db.transaction(["trees", "tree-index"], "readonly");
          const current = tx.objectStore("trees").get("current"),
            records = tx.objectStore("trees").getAll(),
            summaries = tx.objectStore("tree-index").getAll();
          tx.oncomplete = () => {
            const result = {
              version: db.version,
              current: current.result,
              records: records.result.filter((v) => typeof v === "object"),
              summaries: summaries.result,
            };
            db.close();
            resolve(result);
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
  );
async function openCollection(page, mobile = false) {
  if (mobile) {
    await page.getByRole("button", { name: "Abrir menú", exact: true }).tap();
    await page.getByRole("button", { name: "Mis árboles", exact: true }).tap();
  } else
    await page
      .getByRole("button", { name: "Abrir colección de árboles" })
      .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.locator(".collection-item").first()).toBeVisible();
}
async function selectPeople(page, mobile = false) {
  await page
    .getByRole("button", { name: "Seleccionar varias personas" })
    .click();
  // Wait for camera movement before screen-based gestures.
  await page.waitForTimeout(500);
  for (const id of ["parent-a", "child"]) {
    if (mobile) await card(page, id).tap();
    else await card(page, id).click();
  }
  await expect(page.locator(".person-card.selected")).toHaveCount(2);
  await page
    .getByRole("button", { name: "Guardar selección", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Guardar en colección" }),
  ).toBeEnabled();
}
try {
  const context = await browser.newContext({
    locale: "es-ES",
    viewport: { width: 1500, height: 980 },
    acceptDownloads: true,
  });
  const page = await seedLegacy(context);
  const migrated = await storage(page);
  assert.equal(migrated.version, 2);
  assert.equal(migrated.current, fixture.id);
  assert.deepEqual(migrated.records[0], fixture);
  assert.equal(migrated.summaries[0].peopleCount, 4);
  console.log(
    "Existing version-1 storage migrates intact into the collection.",
  );

  await selectPeople(page);
  await page
    .getByLabel("Nombre del nuevo árbol", { exact: true })
    .fill("Rama guardada");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Exportar ZIP", exact: true }).click(),
  ]);
  await download.saveAs("test-results/selection-only.zip");
  const zip = await JSZip.loadAsync(
    await readFile("test-results/selection-only.zip"),
  );
  const manifest = JSON.parse(await zip.file("manifest.json").async("string"));
  assert.equal(manifest.tree.title, "Rama guardada");
  assert.notEqual(manifest.tree.id, fixture.id);
  assert.deepEqual(
    manifest.tree.people.map((p) => p.id),
    ["parent-a", "child"],
  );
  assert.deepEqual(manifest.tree.people[1].parents, ["parent-a"]);
  assert.equal(manifest.tree.people[1].stories, "Recuerdo original");
  assert.equal(manifest.tree.partnerships.length, 0);
  assert.ok(zip.file(manifest.tree.people[1].photoFile));
  await page.getByRole("button", { name: "Guardar en colección" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Árbol original", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".person-card")).toHaveCount(4);
  let data = await storage(page);
  assert.equal(data.current, fixture.id);
  assert.equal(data.summaries.length, 2);
  assert.deepEqual(
    data.records.find((t) => t.id === fixture.id),
    fixture,
  );
  await openCollection(page);
  await page
    .getByRole("button", { name: "Abrir Rama guardada", exact: true })
    .click();
  await expect(page.locator(".person-card")).toHaveCount(2);
  await expect(
    page.getByRole("heading", { name: "Rama guardada", exact: true }),
  ).toBeVisible();
  await saved(page);
  await page.reload();
  await expect(page.locator(".person-card")).toHaveCount(2);
  await expect(
    page.getByRole("heading", { name: "Rama guardada", exact: true }),
  ).toBeVisible();
  console.log(
    "A selection saves to a new collection tree and ZIP, retains internal links/photos, and survives switching and reload.",
  );

  await page.getByRole("button", { name: "Nuevo árbol", exact: true }).click();
  await page.getByLabel("Nombre del árbol", { exact: true }).fill("Destino");
  await page.getByRole("button", { name: "Crear árbol", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Destino", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Añadir persona", exact: true })
    .last()
    .click();
  await page
    .getByRole("dialog")
    .getByLabel("Nombre", { exact: false })
    .first()
    .fill("Persona destino");
  await page
    .getByRole("button", { name: "Añadir al árbol", exact: true })
    .click();
  await page.getByRole("button", { name: "Cerrar ficha", exact: true }).click();
  await saved(page);
  const targetBefore = (await storage(page)).records.find(
    (t) => t.title === "Destino",
  );
  await openCollection(page);
  await expect(page.locator(".collection-item")).toHaveCount(3);
  await page
    .getByRole("button", { name: "Abrir Árbol original", exact: true })
    .click();
  await expect(page.locator(".person-card")).toHaveCount(4);
  await selectPeople(page);
  await page.getByLabel("Destino de la selección").selectOption("existing");
  await page
    .getByLabel("Árbol de destino", { exact: true })
    .selectOption(targetBefore.id);
  await page
    .getByRole("button", { name: "Añadir al árbol", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  data = await storage(page);
  const merged = data.records.find((t) => t.id === targetBefore.id);
  assert.equal(merged.people.length, 3);
  assert.equal(merged.people.find((p) => p.id === "child").photo, photo);
  assert.equal(
    merged.people.find((p) => p.id === "child").stories,
    "Recuerdo original",
  );
  assert.deepEqual(
    data.records.find((t) => t.id === fixture.id),
    fixture,
  );
  assert.equal(data.current, fixture.id);
  console.log(
    "Adding a selection updates only the chosen target; source records remain intact.",
  );

  // The selection stays available; trying to add it again must be atomic.
  await page
    .getByRole("button", { name: "Guardar selección", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Guardar en colección" })
    .waitFor({ state: "visible" });
  await expect(
    page.getByRole("button", { name: "Guardar en colección" }),
  ).toBeEnabled();
  await page.getByLabel("Destino de la selección").selectOption("existing");
  await page
    .getByLabel("Árbol de destino", { exact: true })
    .selectOption(targetBefore.id);
  await page
    .getByRole("button", { name: "Añadir al árbol", exact: true })
    .click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
    "2 identificadores",
  );
  data = await storage(page);
  assert.deepEqual(
    data.records.find((t) => t.id === targetBefore.id),
    merged,
  );
  await page
    .getByRole("button", { name: "Cerrar ventana", exact: true })
    .click();
  await openCollection(page);
  await page
    .getByRole("button", { name: "Abrir Destino", exact: true })
    .click();
  await expect(page.locator(".person-card")).toHaveCount(3);
  await page.getByLabel("Buscar en la familia").fill("Noa");
  await page.getByLabel("Buscar en la familia").press("Enter");
  await page.getByLabel("Apodo", { exact: true }).fill("Solo destino");
  await page.getByRole("button", { name: "Cerrar ficha", exact: true }).click();
  await openCollection(page);
  await page
    .getByRole("button", { name: "Abrir Árbol original", exact: true })
    .click();
  await page.getByLabel("Buscar en la familia").fill("Noa");
  await page.getByLabel("Buscar en la familia").press("Enter");
  await expect(page.getByLabel("Apodo", { exact: true })).toHaveValue("");
  await expect(
    page.getByRole("button", { name: "Deshacer último cambio", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Cerrar ficha", exact: true }).click();
  await openCollection(page);
  await page.waitForTimeout(250); // Finish the modal animation for visual QA.
  await page.screenshot({ path: "test-results/collection-desktop.png" });
  console.log(
    "Duplicate IDs reject the entire addition; copies edit independently and tree switching resets the session undo history.",
  );

  const mobile = await browser.newContext({
    locale: "es-ES",
    viewport: { width: 393, height: 852 },
    isMobile: true,
    hasTouch: true,
  });
  const small = await seedLegacy(mobile);
  await small
    .getByLabel("Filtrar conexiones por familia")
    .selectOption(JSON.stringify(["parent-a", "parent-b"]));
  await selectPeople(small, true);
  await small
    .getByLabel("Nombre del nuevo árbol", { exact: true })
    .fill("Rama móvil");
  await small.getByRole("button", { name: "Guardar en colección" }).tap();
  await expect(small.getByRole("dialog")).toHaveCount(0);
  await openCollection(small, true);
  await small
    .getByRole("button", { name: "Abrir Rama móvil", exact: true })
    .tap();
  await expect(small.locator(".person-card")).toHaveCount(2);
  await expect(
    small.getByRole("heading", { name: "Rama móvil", exact: true }),
  ).toBeVisible();
  await openCollection(small, true);
  await small.waitForTimeout(250);
  await small.screenshot({ path: "test-results/collection-mobile.png" });
  assert.ok(
    await small.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  assert.deepEqual(errors, []);
  console.log(
    "Mobile touch selection, independent save and collection switching verified without page errors or horizontal overflow.",
  );
} catch (error) {
  const failed = browser
    .contexts()
    .flatMap((c) => c.pages())
    .at(-1);
  if (failed)
    await failed.screenshot({ path: "test-results/collection-failure.png" });
  throw error;
} finally {
  await browser.close();
}
