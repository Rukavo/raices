import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";

await mkdir("test-results", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const errors = [];
const base = process.env.RAICES_TEST_URL || "http://127.0.0.1:4173";
const card = (page, id) => page.locator(`.react-flow__node[data-id="${id}"]`);
const coordinates = (page) =>
  page.locator(".react-flow__node-person").evaluateAll((nodes) =>
    Object.fromEntries(
      nodes.map((node) => {
        const match = node.style.transform.match(
          /translate\(([-\d.]+)px,\s*([-\d.]+)px\)/,
        );
        assertPosition(match);
        return [node.dataset.id, { x: Number(match[1]), y: Number(match[2]) }];
        function assertPosition(value) {
          if (!value) throw new Error("Missing node position");
        }
      }),
    ),
  );
const saved = (page) =>
  page.getByText("Guardado localmente", { exact: true }).waitFor();
const rigidMove = (before, after, ids) => {
  const delta = after[ids[0]].x - before[ids[0]].x;
  for (const [id, position] of Object.entries(before)) {
    assert.equal(after[id].y, position.y, `Generation changed for ${id}`);
    if (ids.includes(id))
      assert.ok(
        Math.abs(after[id].x - position.x - delta) < 0.002,
        `Group spacing changed for ${id}`,
      );
    else assert.deepEqual(after[id], position, `Unselected person ${id} moved`);
  }
  return delta;
};
const open = async (context) => {
  context.setDefaultTimeout(10000);
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(base);
  await expect(page.locator(".person-card")).toHaveCount(14);
  await saved(page);
  return page;
};
const fit = async (page) => {
  await page
    .getByRole("button", { name: "Ajustar árbol a la pantalla" })
    .click();
  // Wait for camera animation before using screen coordinates for gestures.
  await page.waitForTimeout(500);
};

try {
  const context = await browser.newContext({
    locale: "es-ES",
    viewport: { width: 1500, height: 980 },
    acceptDownloads: true,
  });
  const page = await open(context);
  let previous = await coordinates(page);
  for (const [relation, reference] of [
    ["sibling", "mateo"],
    ["child", "mateo"],
    ["parent", "antonio"],
    ["partner", "clara"],
  ]) {
    await page
      .getByRole("button", { name: "Añadir persona", exact: true })
      .last()
      .click();
    const modal = page.getByRole("dialog");
    await modal
      .getByLabel("Nombre", { exact: false })
      .first()
      .fill(`Nueva persona ${relation}`);
    await modal.getByLabel("Relación", { exact: true }).selectOption(relation);
    await modal
      .getByLabel("Persona de referencia", { exact: true })
      .selectOption(reference);
    await modal.getByRole("button", { name: "Añadir al árbol" }).click();
    await expect(page.locator(".person-card")).toHaveCount(
      Object.keys(previous).length + 1,
    );
    const after = await coordinates(page);
    for (const [id, position] of Object.entries(previous))
      assert.deepEqual(after[id], position, `${relation} moved ${id}`);
    await page
      .getByRole("button", { name: "Cerrar ficha", exact: true })
      .click();
    await saved(page);
    previous = after;
  }
  await page.reload();
  await expect(page.locator(".person-card")).toHaveCount(18);
  assert.deepEqual(await coordinates(page), previous);
  console.log(
    "All existing coordinates survive four related additions and reload.",
  );
  await fit(page);
  await card(page, "javier").click({ modifiers: ["Control"] });
  await card(page, "isabel").click({ modifiers: ["Control"] });
  await expect(page.locator(".person-card.selected")).toHaveCount(2);
  await expect(page.getByRole("status")).toContainText(
    "2 personas seleccionadas",
  );
  const before = await coordinates(page);
  const box = await card(page, "javier").boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    box.x + box.width / 2 - 100,
    box.y + box.height / 2 + 65,
    { steps: 15 },
  );
  await page.mouse.up();
  await expect
    .poll(async () => (await coordinates(page)).javier.x)
    .not.toBe(before.javier.x);
  const after = await coordinates(page);
  rigidMove(before, after, ["javier", "isabel"]);
  await saved(page);
  await page.screenshot({ path: "test-results/stable-group-desktop.png" });
  await page
    .getByRole("button", { name: "Deshacer último cambio", exact: true })
    .click();
  await expect.poll(() => coordinates(page)).toEqual(before);
  console.log(
    "Control selection moves a rigid group horizontally; other people stay fixed; one Undo restores it.",
  );

  // Rectangle selection and drag via its selection frame.
  await page.getByRole("button", { name: "Limpiar selección" }).click();
  await fit(page);
  const a = await card(page, "javier").boundingBox(),
    b = await card(page, "isabel").boundingBox();
  const left = Math.min(a.x, b.x) - 4,
    top = Math.min(a.y, b.y) - 8;
  const right = Math.max(a.x + a.width, b.x + b.width) + 4,
    bottom = Math.max(a.y + a.height, b.y + b.height) + 8;
  await page.keyboard.down("Shift");
  await page.mouse.move(left, top);
  await page.mouse.down();
  await page.mouse.move(right, bottom, { steps: 15 });
  await page.mouse.up();
  await page.keyboard.up("Shift");
  await expect(page.locator(".person-card.selected")).toHaveCount(2);
  const rectangleBefore = await coordinates(page);
  const frame = await page
    .locator(".react-flow__nodesselection-rect")
    .boundingBox();
  assert.ok(frame);
  const grabX = frame.x + frame.width / 2,
    grabY = frame.y + frame.height / 2;
  await page.mouse.move(grabX, grabY);
  await page.mouse.down();
  await page.mouse.move(grabX - 90, grabY + 40, { steps: 15 });
  await page.mouse.up();
  await expect
    .poll(async () => (await coordinates(page)).javier.x)
    .not.toBe(rectangleBefore.javier.x);
  const rectangleAfter = await coordinates(page);
  rigidMove(rectangleBefore, rectangleAfter, ["javier", "isabel"]);
  console.log(
    "Shift rectangle selection and selection-frame dragging verified.",
  );
  await saved(page);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: /Exportar copia ZIP/ }).click(),
  ]);
  const backup = "test-results/stable-group.zip";
  await download.saveAs(backup);
  await page.reload();
  await expect(page.locator(".person-card")).toHaveCount(18);
  assert.deepEqual(await coordinates(page), rectangleAfter);

  const mobile = await browser.newContext({
    locale: "es-ES",
    viewport: { width: 393, height: 852 },
    isMobile: true,
    hasTouch: true,
  });
  const small = await open(mobile);
  await small.locator('input[type="file"]').first().setInputFiles(backup);
  await small
    .getByRole("button", { name: "Restaurar árbol", exact: true })
    .click();
  await expect(small.locator(".person-card")).toHaveCount(18);
  assert.deepEqual(await coordinates(small), rectangleAfter);
  console.log(
    "ZIP restores exact fixed positions in an independent mobile store.",
  );
  await small
    .getByLabel("Filtrar conexiones por familia")
    .selectOption(JSON.stringify(["isabel", "javier"]));
  await small.waitForTimeout(500);
  await small
    .getByRole("button", { name: "Seleccionar varias personas" })
    .tap();
  await card(small, "javier").tap();
  await card(small, "isabel").tap();
  await expect(small.locator(".person-card.selected")).toHaveCount(2);
  const mobileBefore = await coordinates(small);
  const touchBox = await card(small, "javier").boundingBox();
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
      touchPoints: [{ x: x - (50 * i) / 12, y: y + (30 * i) / 12, id: 1 }],
    });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect
    .poll(async () => (await coordinates(small)).javier.x)
    .not.toBe(mobileBefore.javier.x);
  const mobileAfter = await coordinates(small);
  rigidMove(mobileBefore, mobileAfter, ["javier", "isabel"]);
  await small.screenshot({ path: "test-results/stable-group-mobile.png" });
  assert.ok(
    await small.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await small.getByLabel("Filtrar conexiones por familia").selectOption("");
  await expect(small.locator(".person-card")).toHaveCount(18);
  const fullAfter = await coordinates(small);
  rigidMove(rectangleAfter, fullAfter, ["javier", "isabel"]);
  console.log(
    "Touch selection and group drag preserve every generation and all nonselected people, also after leaving a family view.",
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
