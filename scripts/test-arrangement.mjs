import { chromium, expect } from "@playwright/test";
import { mkdir, readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import JSZip from "jszip";

await mkdir("test-results", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
  locale: "es-ES",
  viewport: { width: 1500, height: 980 },
  acceptDownloads: true,
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const base = process.env.RAICES_TEST_URL || "http://127.0.0.1:4173";
const card = (p, id) => p.locator(`.react-flow__node[data-id="${id}"]`);
const world = (p, id) =>
  card(p, id).evaluate((el) => {
    const m = el.style.transform.match(
      /translate\(([-\d.]+)px,\s*([-\d.]+)px\)/,
    );
    if (!m) throw new Error(el.style.transform);
    return { x: Number(m[1]), y: Number(m[2]) };
  });
try {
  await page.goto(base);
  await page.locator(".person-card").first().waitFor();
  await expect(page.locator(".eyebrow")).toHaveCount(0);
  await expect(
    page.getByText("Cada vida es una rama de nuestra historia.", {
      exact: true,
    }),
  ).toHaveCount(0);
  const mode = page.getByLabel("Modo de visualización");
  await expect(mode).toHaveValue("modern");
  const original = await world(page, "mateo");
  const paths = () =>
    page
      .locator(".react-flow__edge-family .react-flow__edge-path")
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("d")));
  const beforePaths = await paths();
  await page.waitForTimeout(500); // Let the initial camera animation finish.
  const box = await card(page, "mateo").boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    box.x + box.width / 2 - 150,
    box.y + box.height / 2 + 70,
    { steps: 15 },
  );
  await expect
    .poll(
      async () => {
        const duringPaths = await paths();
        return (
          duringPaths.length === beforePaths.length &&
          duringPaths.some((path, index) => path !== beforePaths[index])
        );
      },
      { message: "Connections did not follow the drag." },
    )
    .toBe(true);
  assert.equal((await world(page, "mateo")).y, original.y);
  await page.mouse.up();
  await expect(
    page.getByRole("button", { name: "Restablecer distribución del árbol" }),
  ).toBeVisible();
  const moved = await world(page, "mateo");
  assert.ok(
    moved.x < original.x - 120,
    `Drop was not honoured: ${JSON.stringify({ original, moved })}`,
  );
  assert.equal(moved.y, (await world(page, "clara")).y);
  assert.ok(moved.y > (await world(page, "javier")).y);
  assert.ok(moved.y < (await world(page, "olivia")).y);
  await expect(
    page.getByRole("complementary", { name: "Ficha de persona" }),
  ).toHaveCount(0);
  await mode.selectOption("classic");
  await expect(page.locator(".scroll-frame")).toHaveCount(14);
  assert.ok((await page.locator(".branch-leaves path").count()) > 0);
  await page.getByText("Guardado localmente", { exact: true }).waitFor();
  await page.screenshot({ path: "test-results/classic-tree.png" });
  await page.reload();
  await page.locator(".person-card").first().waitFor();
  await expect(mode).toHaveValue("classic");
  assert.equal((await world(page, "mateo")).x, moved.x);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: /Exportar copia ZIP/ }).click(),
  ]);
  await download.saveAs("test-results/arranged-classic.zip");
  const zip = await JSZip.loadAsync(
    await readFile("test-results/arranged-classic.zip"),
  );
  const manifest = JSON.parse(await zip.file("manifest.json").async("string"));
  assert.equal(manifest.tree.viewMode, "classic");
  assert.ok(
    Number.isFinite(
      manifest.tree.people.find((p) => p.id === "mateo").layoutPosition.x,
    ),
  );
  assert.equal(manifest.tree.people.length, 14);
  await mode.selectOption("minimal");
  await expect(page.locator(".theme-minimal")).toHaveCount(1);
  await expect(page.locator(".scroll-frame")).toHaveCount(0);
  await page.screenshot({ path: "test-results/minimal-tree.png" });
  await page
    .getByRole("button", { name: "Restablecer distribución del árbol" })
    .click();
  await expect(
    page.getByRole("button", { name: "Restablecer distribución del árbol" }),
  ).toHaveCount(0);
  assert.equal((await world(page, "mateo")).x, original.x);
  console.log(
    "Desktop: dragging, generational snap, three styles, reload, reset and complete ZIP verified.",
  );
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
  await small
    .locator('input[type="file"]')
    .first()
    .setInputFiles("test-results/arranged-classic.zip");
  await small
    .getByRole("button", { name: "Restaurar árbol", exact: true })
    .click();
  await expect(small.getByLabel("Modo de visualización")).toHaveValue(
    "classic",
  );
  assert.equal((await world(small, "mateo")).x, moved.x);
  await small
    .getByLabel("Filtrar conexiones por familia")
    .selectOption(JSON.stringify(["antonio", "carmen"]));
  await expect(small.locator(".person-card")).toHaveCount(4);
  await expect(card(small, "antonio")).toBeInViewport({ ratio: 0.9 });
  const before = await world(small, "antonio"),
    touchBox = await card(small, "antonio").boundingBox();
  const cdp = await mobile.newCDPSession(small),
    x = touchBox.x + touchBox.width / 2,
    y = touchBox.y + touchBox.height / 2;
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y, id: 1 }],
  });
  for (let i = 1; i <= 12; i++)
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: x - (60 * i) / 12, y: y + (25 * i) / 12, id: 1 }],
    });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect
    .poll(async () => (await world(small, "antonio")).x)
    .toBeLessThan(before.x - 30);
  assert.equal(
    (await world(small, "antonio")).y,
    (await world(small, "carmen")).y,
  );
  assert.ok(
    await small.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await small.screenshot({ path: "test-results/classic-mobile.png" });
  assert.deepEqual(errors, []);
  console.log(
    "Mobile: cross-device style/layout restoration and one-finger dragging verified.",
  );
} catch (error) {
  const failed = browser
    .contexts()
    .flatMap((c) => c.pages())
    .at(-1);
  if (failed) {
    await failed.screenshot({ path: "test-results/arrangement-failure.png" });
    console.log(
      await failed.evaluate(() => ({
        viewport: document
          .querySelector(".react-flow__viewport")
          ?.getAttribute("style"),
        cards: [...document.querySelectorAll(".react-flow__node-person")].map(
          (n) => ({
            id: n.getAttribute("data-id"),
            style: n.getAttribute("style"),
          }),
        ),
      })),
    );
  }
  throw error;
} finally {
  await browser.close();
}
