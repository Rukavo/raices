import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { chromium, expect } from "@playwright/test";
import JSZip from "jszip";

const baseURL = process.env.RAICES_TEST_URL ?? "http://127.0.0.1:4173";
const errors = [];
const browser = await chromium.launch({ channel: "chrome", headless: true });
const snapshots = (page) =>
  page
    .locator(".react-flow__node-person")
    .evaluateAll((nodes) =>
      Object.fromEntries(nodes.map((n) => [n.dataset.id, n.style.transform])),
    );
const frame = async (page) => {
  await page.waitForTimeout(800);
  const sizes = await page.locator(".canvas-wrap").evaluate((canvas) => {
    const cards = [...canvas.querySelectorAll(".person-card")].map((card) =>
      card.getBoundingClientRect(),
    );
    return {
      top: Math.min(...cards.map((r) => r.top)),
      bottom: Math.max(...cards.map((r) => r.bottom)),
      toolbar: canvas.querySelector(".canvas-topline").getBoundingClientRect()
        .bottom,
      controls: canvas.querySelector(".canvas-controls").getBoundingClientRect()
        .top,
      width: document.documentElement.scrollWidth,
    };
  });
  assert.ok(
    sizes.toolbar <= sizes.top && sizes.bottom <= sizes.controls,
    JSON.stringify(sizes),
  );
  assert.equal(sizes.width, page.viewportSize().width);
};
await mkdir("test-results", { recursive: true });
try {
  const page = await browser.newPage({
    locale: "es-ES",
    viewport: { width: 1600, height: 1080 },
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(baseURL);
  const style = page.getByLabel("Modo de visualización");
  const orientation = page.getByLabel("Orientación del árbol");
  await expect(page.locator(".person-card")).toHaveCount(14);
  await expect(style).toHaveValue("modern");
  await expect(style.locator("option")).toHaveText([
    "Moderno",
    "Clásico",
    "Pergamino",
    "Constelación",
    "Minimalista",
  ]);
  const vertical = await snapshots(page);
  for (const direction of ["vertical", "horizontal"]) {
    await orientation.selectOption(direction);
    await frame(page);
    const before = await snapshots(page);
    for (const [mode, ornament] of [
      ["classic", ".scroll-frame"],
      ["constellation", ".orbit"],
      ["parchment", ".parchment-sheet"],
    ]) {
      await style.selectOption(mode);
      await expect(page.locator(ornament)).toHaveCount(14);
      await expect(page.locator(".family-marker")).toHaveCount(5);
      await expect(page.locator(".union-marker")).toHaveCount(5);
      assert.deepEqual(await snapshots(page), before);
      await page.locator(".canvas-wrap").screenshot({
        path: "test-results/" + mode + "-" + direction + ".png",
        animations: "disabled",
      });
    }
  }
  await orientation.selectOption("vertical");
  assert.deepEqual(await snapshots(page), vertical);
  await page.getByText("Guardado localmente", { exact: true }).waitFor();
  await page.reload();
  await expect(style).toHaveValue("parchment");
  await frame(page);
  const f1 = page.locator(".family-marker").filter({ hasText: "F1" });
  const color = await f1.evaluate((node) => getComputedStyle(node).color);
  await f1.click();
  await expect(page.locator(".person-card")).toHaveCount(4);
  await expect(f1).toHaveCSS("color", color);
  await frame(page);
  await page.locator(".canvas-wrap").screenshot({
    path: "test-results/parchment-family.png",
  });
  await page
    .getByRole("button", { name: "Seleccionar varias personas" })
    .click();
  for (const id of ["antonio", "carmen"])
    await page.locator('.react-flow__node[data-id="' + id + '"]').click();
  await expect(page.locator(".person-card.selected")).toHaveCount(2);
  await style.selectOption("classic");
  await expect(page.locator(".person-card.selected")).toHaveCount(2);
  await style.selectOption("constellation");
  await expect(page.locator(".person-card.selected")).toHaveCount(2);
  await style.selectOption("parchment");
  await expect(
    page.locator(".person-card.selected .parchment-sheet"),
  ).toHaveCount(2);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: /Exportar copia ZIP/ }).click(),
  ]);
  const zip = await JSZip.loadAsync(await readFile(await download.path()));
  const manifest = JSON.parse(await zip.file("manifest.json").async("string"));
  assert.equal(manifest.tree.viewMode, "parchment");
  assert.equal(manifest.tree.people.length, 14);
  // A local app icon exercises the photo crop without using any personal data.
  Object.assign(manifest.tree.people[0], {
    name: "Antonio José María",
    lastName1: "Rodríguez",
    lastName2: "de la Fuente",
    photoFile: "photos/0.png",
  });
  zip.file("photos/0.png", await readFile("public/icon.png"));
  zip.file("manifest.json", JSON.stringify(manifest));
  const mobile = await browser.newPage({
    locale: "en-GB",
    viewport: { width: 393, height: 852 },
    screen: { width: 393, height: 852 },
    isMobile: true,
    hasTouch: true,
  });
  mobile.on("pageerror", (e) => errors.push(e.message));
  await mobile.addInitScript(() => {
    window.CapacitorCustomPlatform = { name: "android" };
    Object.defineProperty(screen.orientation, "type", {
      get: () => "portrait-primary",
    });
  });
  await mobile.goto(baseURL);
  await expect(mobile.locator(".person-card")).toHaveCount(14);
  await frame(mobile);
  await mobile
    .locator('input[type="file"]')
    .first()
    .setInputFiles({
      name: "parchment.zip",
      mimeType: "application/zip",
      buffer: await zip.generateAsync({ type: "nodebuffer" }),
    });
  await mobile
    .getByRole("button", { name: "Restore tree", exact: true })
    .click();
  const mode = mobile.getByLabel("Display mode");
  await expect(
    mobile.getByText("Tree imported.", { exact: true }),
  ).toBeVisible();
  await expect(mode).toHaveValue("parchment");
  await expect(mode.locator("option:checked")).toHaveText("Parchment");
  await mobile
    .locator(".family-filter:not(.mode-filter,.orientation-filter) select")
    .selectOption({ index: 1 });
  await expect(mobile.locator(".person-card")).toHaveCount(4);
  await frame(mobile);
  const photo = mobile.locator(
    '.react-flow__node[data-id="antonio"] .person-card',
  );
  for (const name of ["constellation", "classic", "parchment"]) {
    await mode.selectOption(name);
    await expect(photo.locator("img")).toBeVisible();
    assert.ok(
      await photo.evaluate((card) => {
        const text = card
          .querySelector(".person-card-text")
          .getBoundingClientRect();
        const bounds = card.getBoundingClientRect();
        return (
          card.querySelector("img").naturalWidth > 0 &&
          text.bottom < bounds.bottom - 3 &&
          text.top > bounds.top + 3
        );
      }),
    );
    await mobile.screenshot({
      path: "test-results/" + name + "-android.png",
      animations: "disabled",
    });
  }
  assert.deepEqual(errors, []);
  console.log(
    "Five styles, independent orientations, family focus, group selection, persistence, mobile ZIP restore and photo layout passed.",
  );
} finally {
  await browser.close();
}
