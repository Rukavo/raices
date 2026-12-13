import { _electron as electron, expect } from "@playwright/test";
import path from "node:path";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile } from "node:fs/promises";
import JSZip from "jszip";

await mkdir("test-results", { recursive: true });
const executablePath = path.resolve("release/windows/win-unpacked/Raices.exe");
const profile = await mkdtemp(path.resolve("test-results/electron-profile-"));
const app = await electron.launch({
  executablePath,
  env: { ...process.env, RAICES_TEST_PROFILE: profile },
  timeout: 30000,
});
try {
  const window = await app.firstWindow();
  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0].webContents.setBackgroundThrottling(false),
  );
  const errors = [];
  window.on("pageerror", (err) => errors.push(err.message));
  await window.locator(".person-card").first().waitFor();
  await window.locator(".language-selector select").selectOption("en");
  await expect(
    window.getByLabel("Search the family", { exact: true }),
  ).toBeVisible();
  await expect(
    window.getByText("Saved locally", { exact: true }),
  ).toBeVisible();
  await window.reload();
  await expect(window.locator(".language-selector select")).toHaveValue("en");
  await expect(
    window.getByText("Saved locally", { exact: true }),
  ).toBeVisible();
  await window.locator(".language-selector select").selectOption("es");
  console.log(
    "Packaged Windows app: English/Spanish selection and preference after reload verified.",
  );
  assert.equal(await window.locator(".person-card").count(), 14);
  await window.getByLabel("Buscar en la familia").fill("Mateo");
  await window.getByLabel("Buscar en la familia").press("Enter");
  await window.getByRole("button", { name: "Explorar su rama" }).click();
  await expect(
    window.locator('.react-flow__node[data-id="clara"]'),
  ).toBeAttached();
  await expect(window.locator(".person-card")).toHaveCount(11);
  await window.getByRole("button", { name: "Ver todo el árbol" }).click();
  await expect(window.locator(".person-card")).toHaveCount(14);
  await window.getByLabel("Buscar en la familia").fill("");
  console.log("Packaged Windows app: branch exploration includes siblings.");
  const familySelector = window.getByLabel("Filtrar conexiones por familia");
  const family = await familySelector
    .locator("option")
    .nth(1)
    .getAttribute("value");
  await familySelector.selectOption(family);
  await expect(window.locator(".react-flow__edge-family")).toHaveCount(1);
  await expect(window.locator(".person-card")).toHaveCount(4);
  await familySelector.selectOption("");
  await expect(window.locator(".person-card")).toHaveCount(14);
  await window.waitForTimeout(450); // Let the return-to-tree camera transition finish.
  const mode = window.getByLabel("Modo de visualización");
  await mode.selectOption("constellation");
  await expect(window.locator(".orbit")).toHaveCount(14);
  await mode.selectOption("parchment");
  await expect(window.locator(".parchment-sheet")).toHaveCount(14);
  await mode.selectOption("classic");
  await expect(window.locator(".scroll-frame")).toHaveCount(14);
  const movedCard = window.locator('.react-flow__node[data-id="mateo"]');
  await expect(movedCard).toBeInViewport({ ratio: 0.95 });
  const box = await movedCard.boundingBox();
  await window.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await window.mouse.down();
  await window.mouse.move(
    box.x + box.width / 2 - 85,
    box.y + box.height / 2 + 35,
    { steps: 12 },
  );
  await window.mouse.up();
  await expect(
    window.getByRole("button", { name: "Restablecer distribución del árbol" }),
  ).toBeVisible();
  await window.waitForTimeout(300); // The UI ignores the click immediately following a drag.
  const security = await app.evaluate(({ BrowserWindow }) => {
    const options =
      BrowserWindow.getAllWindows()[0].webContents.getLastWebPreferences();
    return {
      sandbox: options.sandbox,
      nodeIntegration: options.nodeIntegration,
      contextIsolation: options.contextIsolation,
    };
  });
  assert.deepEqual(security, {
    sandbox: true,
    nodeIntegration: false,
    contextIsolation: true,
  });
  const coordinates = () =>
    window.locator(".react-flow__node-person").evaluateAll((nodes) =>
      Object.fromEntries(
        nodes.map((node) => {
          const match = node.style.transform.match(
            /translate\(([-\d.]+)px,\s*([-\d.]+)px\)/,
          );
          if (!match) throw new Error("Missing native position");
          return [
            node.dataset.id,
            { x: Number(match[1]), y: Number(match[2]) },
          ];
        }),
      ),
    );
  await window.getByRole("button", { name: "Limpiar selección" }).click();
  for (const id of ["javier", "isabel"])
    await window
      .locator(`.react-flow__node[data-id="${id}"]`)
      .click({ modifiers: ["Control"] });
  await expect(window.locator(".person-card.selected")).toHaveCount(2);
  const beforeGroup = await coordinates();
  const groupBox = await window
    .locator('.react-flow__node[data-id="javier"]')
    .boundingBox();
  await window.mouse.move(
    groupBox.x + groupBox.width / 2,
    groupBox.y + groupBox.height / 2,
  );
  await window.mouse.down();
  await window.mouse.move(
    groupBox.x + groupBox.width / 2 - 80,
    groupBox.y + groupBox.height / 2 + 40,
    { steps: 15 },
  );
  await window.mouse.up();
  await expect
    .poll(async () => (await coordinates()).javier.x)
    .not.toBe(beforeGroup.javier.x);
  const afterGroup = await coordinates(),
    groupDelta = afterGroup.javier.x - beforeGroup.javier.x;
  for (const [id, position] of Object.entries(beforeGroup)) {
    assert.equal(afterGroup[id].y, position.y);
    if (["javier", "isabel"].includes(id))
      assert.ok(Math.abs(afterGroup[id].x - position.x - groupDelta) < 0.002);
    else assert.deepEqual(afterGroup[id], position);
  }
  console.log(
    "Packaged Windows app: multiple selection and rigid group movement verified.",
  );
  await window
    .getByRole("button", { name: "Guardar selección", exact: true })
    .click();
  await window
    .getByLabel("Nombre del nuevo árbol", { exact: true })
    .fill("Rama de prueba");
  await window
    .getByRole("button", { name: "Guardar en colección", exact: true })
    .click();
  await expect(window.getByRole("dialog")).toHaveCount(0);
  await expect(window.locator(".person-card")).toHaveCount(14);
  await window
    .getByRole("button", { name: "Abrir colección de árboles" })
    .click();
  await expect(window.locator(".collection-item")).toHaveCount(2);
  await window
    .getByRole("button", { name: "Abrir Rama de prueba", exact: true })
    .click();
  await expect(window.locator(".person-card")).toHaveCount(2);
  await window
    .getByRole("button", { name: "Abrir colección de árboles" })
    .click();
  await window
    .getByRole("button", { name: "Abrir Familia Rivera", exact: true })
    .click();
  await expect(window.locator(".person-card")).toHaveCount(14);
  console.log(
    "Packaged Windows app: saving a selection and switching independent collection trees verified.",
  );
  await window.waitForTimeout(300); // Ignore the click immediately following a drag.
  await window.locator(".person-card").filter({ hasText: "Mateo" }).click();
  await window.getByLabel("Apodo", { exact: true }).fill("Prueba nativa");
  await window
    .getByRole("button", { name: "Cerrar ficha", exact: true })
    .click();
  await window.getByText("Guardado localmente", { exact: true }).waitFor();
  await window.reload();
  await window.locator(".person-card").filter({ hasText: "Mateo" }).click();
  assert.equal(
    await window.getByLabel("Apodo", { exact: true }).inputValue(),
    "Prueba nativa",
  );
  await window
    .getByRole("button", { name: "Cerrar ficha", exact: true })
    .click();
  const file = path.resolve("test-results/native-backup.zip");
  await app.evaluate(({ session }, filename) => {
    globalThis.raicesDownload = new Promise((resolve) =>
      session.defaultSession.once("will-download", (_event, item) => {
        item.setSavePath(filename);
        item.once("done", (_event, state) => resolve(state));
      }),
    );
  }, file);
  await window.getByRole("button", { name: /Exportar copia ZIP/ }).click();
  assert.equal(
    await app.evaluate(() => globalThis.raicesDownload),
    "completed",
  );
  const archive = await JSZip.loadAsync(await readFile(file));
  const manifest = JSON.parse(
    await archive.file("manifest.json").async("string"),
  );
  assert.equal(manifest.tree.people.length, 14);
  assert.equal(manifest.tree.viewMode, "classic");
  assert.ok(
    Number.isFinite(
      manifest.tree.people.find((p) => p.id === "mateo").layoutPosition.x,
    ),
  );
  await window.locator('input[type="file"]').first().setInputFiles(file);
  await window
    .getByRole("button", { name: "Restaurar árbol", exact: true })
    .click();
  assert.equal(await window.locator(".person-card").count(), 14);
  await expect(mode).toHaveValue("classic");
  await window.screenshot({ path: "test-results/native-windows.png" });
  await window
    .getByRole("button", { name: "Restablecer distribución del árbol" })
    .click();
  await mode.selectOption("modern");
  await window.getByText("Guardado localmente", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  await window
    .getByRole("button", { name: "Abrir colección de árboles" })
    .click();
  await window
    .getByRole("button", { name: "Eliminar Rama de prueba", exact: true })
    .click();
  await window
    .getByRole("button", { name: "Eliminar árbol", exact: true })
    .click();
  await expect(window.locator(".collection-item")).toHaveCount(1);
  await window.getByRole("button", { name: "Cerrar", exact: true }).click();
  await window.reload();
  await expect(window.locator(".person-card")).toHaveCount(14);
  await window.getByText("Guardado localmente", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Packaged Windows app: confirmed collection deletion preserves the active tree after reload.",
  );
  console.log(
    "Packaged Windows app: UI, persistence, ZIP download and Electron sandbox verified.",
  );
} finally {
  await app.close();
}
