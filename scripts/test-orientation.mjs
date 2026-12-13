import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";

const browser = await chromium.launch({ channel: "chrome", headless: true });
const baseURL = process.env.RAICES_TEST_URL ?? "http://127.0.0.1:4173";
const coordinates = (page) =>
  page
    .locator(".react-flow__node-person")
    .evaluateAll((nodes) =>
      Object.fromEntries(
        nodes.map((node) => [
          node.dataset.id,
          [
            new DOMMatrix(node.style.transform).m41,
            new DOMMatrix(node.style.transform).m42,
          ],
        ]),
      ),
    );
const card = (page, id) =>
  page.locator(`.react-flow__node-person[data-id="${id}"]`);
const errors = [];
try {
  const page = await browser.newPage({
    viewport: { width: 1500, height: 980 },
    locale: "es-ES",
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(baseURL);
  const orientation = page.getByLabel("Orientación del árbol");
  await expect(page.locator(".person-card")).toHaveCount(14);
  await expect(orientation).toHaveValue("vertical");
  await card(page, "mateo").press("Shift+ArrowLeft");
  const vertical = await coordinates(page);
  await orientation.selectOption("horizontal");
  await expect
    .poll(async () => (await coordinates(page)).olivia[0])
    .toBeGreaterThan((await coordinates(page)).mateo[0]);
  await expect
    .poll(async () => (await coordinates(page)).mateo[0])
    .toBe((await coordinates(page)).sofia[0]);
  // Use the real drag gesture, allowing the switch's fit animation to finish.
  await page.waitForTimeout(650);
  const before = await coordinates(page);
  const box = await card(page, "mateo").boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    box.x + box.width / 2 + 23,
    box.y + box.height / 2 - 54,
    { steps: 12 },
  );
  await page.mouse.up();
  await expect
    .poll(async () => (await coordinates(page)).mateo[1])
    .toBeLessThan(before.mateo[1]);
  const horizontal = await coordinates(page);
  assert.equal(horizontal.mateo[0], before.mateo[0]);
  for (const id of Object.keys(before))
    if (id !== "mateo") assert.deepEqual(horizontal[id], before[id], id);
  await orientation.selectOption("vertical");
  assert.deepEqual(await coordinates(page), vertical);
  await orientation.selectOption("horizontal");
  assert.deepEqual(await coordinates(page), horizontal);
  await page.getByText("Guardado localmente", { exact: true }).waitFor();
  await page.reload();
  await expect(orientation).toHaveValue("horizontal");
  assert.deepEqual(await coordinates(page), horizontal);
  await orientation.selectOption("vertical");
  assert.deepEqual(await coordinates(page), vertical);
  await orientation.selectOption("horizontal");
  await page
    .getByRole("button", { name: "Restablecer distribución del árbol" })
    .click();
  await expect.poll(() => coordinates(page)).toEqual(before);
  await orientation.selectOption("vertical");
  assert.deepEqual(await coordinates(page), vertical);
  await page.context().close();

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
  const mobileOrientation = mobile.getByLabel("Tree orientation");
  await mobileOrientation.selectOption("horizontal");
  await expect(mobileOrientation).toBeVisible();
  await expect(mobile.locator("html")).toHaveAttribute(
    "data-platform",
    "android",
  );
  await expect
    .poll(async () => (await coordinates(mobile)).sofia[0])
    .toBe((await coordinates(mobile)).mateo[0]);
  await mobile.getByText("Saved locally", { exact: true }).waitFor();
  await mobile.reload();
  await expect(mobileOrientation).toHaveValue("horizontal");
  assert.equal(
    await mobile.locator("html").evaluate((root) => root.scrollWidth),
    393,
  );
  assert.deepEqual(errors, []);
  console.log(
    "Orientation selector, constrained drag, independent layouts, reload and reset verified. Android portrait simulation passed.",
  );
} finally {
  await browser.close();
}
