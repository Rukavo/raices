import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";

await mkdir("test-results", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const base = process.env.RAICES_TEST_URL || "http://127.0.0.1:4173";
const errors = [];
async function snapshot(page) {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open("raices-local");
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result,
            tx = db.transaction(["trees", "tree-index"]);
          const trees = tx.objectStore("trees").getAll(),
            index = tx.objectStore("tree-index").getAll();
          tx.oncomplete = () => {
            db.close();
            resolve({ trees: trees.result, index: index.result });
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
  );
}
try {
  for (const mobile of [false, true]) {
    const context = await browser.newContext({
      locale: "en-GB",
      viewport: mobile
        ? { width: 393, height: 852 }
        : { width: 1500, height: 980 },
      screen: mobile
        ? { width: 393, height: 852 }
        : { width: 1500, height: 980 },
      isMobile: mobile,
      hasTouch: mobile,
      acceptDownloads: true,
    });
    if (mobile)
      await context.addInitScript(() => {
        window.CapacitorCustomPlatform = { name: "android" };
        window.Capacitor = {
          PluginHeaders: [
            {
              name: "InterfaceHaptics",
              methods: [{ name: "tap", rtype: "promise" }],
            },
          ],
          nativePromise: async () => {},
        };
        Object.defineProperty(screen.orientation, "type", {
          get: () => "portrait-primary",
        });
      });
    const page = await context.newPage();
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(base);
    await expect(
      page.getByRole("combobox", { name: "Language", exact: true }),
    ).toHaveValue("en");
    await expect(
      page.getByLabel("Search the family", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Saved locally", { exact: true }),
    ).toBeVisible();
    await expect(page.locator(".person-card")).toHaveCount(14);
    const original = await snapshot(page);
    const positions = () =>
      page
        .locator(".react-flow__node-person")
        .evaluateAll((nodes) =>
          nodes.map((n) => [n.dataset.id, n.style.transform]),
        );
    const before = await positions();
    await page
      .getByRole("combobox", { name: "Language", exact: true })
      .selectOption("es");
    await expect(
      page.getByLabel("Buscar en la familia", { exact: true }),
    ).toBeVisible();
    assert.equal(await page.locator("html").getAttribute("lang"), "es");
    assert.deepEqual(await positions(), before);
    assert.deepEqual(await snapshot(page), original);
    await page.reload();
    await expect(
      page.getByRole("combobox", { name: "Idioma", exact: true }),
    ).toHaveValue("es");
    await page
      .getByRole("combobox", { name: "Idioma", exact: true })
      .selectOption("en");
    await page.getByLabel("Search the family", { exact: true }).fill("Mateo");
    await page.getByLabel("Search the family", { exact: true }).press("Enter");
    await expect(
      page.getByLabel("Person profile", { exact: true }),
    ).toBeVisible();
    await expect(page.getByLabel("Nickname", { exact: true })).toBeVisible();
    await page.getByRole("tab", { name: "Family", exact: true }).click();
    await expect(page.getByLabel("Parent 1", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("option", { name: "Marriage", exact: true }).first(),
    ).toBeAttached();
    await page.getByRole("tab", { name: "Story", exact: true }).click();
    await expect(
      page.getByRole("textbox", { name: "Story and memories", exact: true }),
    ).toHaveValue("Recopila las recetas y fotografías de la familia.");
    await page
      .getByRole("button", { name: "Close profile", exact: true })
      .click();
    if (mobile)
      await page
        .getByRole("button", { name: "Open menu", exact: true })
        .click();
    await page.getByRole("button", { name: "Help", exact: true }).click();
    await expect(
      page.getByRole("heading", {
        name: "Take it to another device",
        exact: true,
      }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Close window", exact: true })
      .click();
    await page.getByLabel("Search the family", { exact: true }).fill("");
    if (mobile)
      await page
        .getByRole("button", { name: "Open menu", exact: true })
        .click();
    await page.getByRole("button", { name: "My trees", exact: true }).click();
    await expect(page.locator(".collection-item")).toHaveCount(1);
    await expect(page.locator(".collection-item")).toContainText("people");
    await page
      .getByRole("button", { name: "Close window", exact: true })
      .click();
    await page.getByRole("button", { name: "Import", exact: true }).click();
    await expect(
      page.getByText("From Excel or CSV", { exact: true }),
    ).toBeVisible();
    await page.locator('input[type="file"][accept^=".xlsx"]').setInputFiles({
      name: "invalid.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("Wrong,Header\nA,B"),
    });
    await expect(page.getByRole("alert")).toContainText(
      "No sheet contains the ID and Name columns",
    );
    await page
      .getByRole("button", { name: "Close window", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Dismiss notification", exact: true })
      .click();
    if (mobile) {
      const toolbar = await page.locator(".tree-toolbar").boundingBox();
      const canvas = await page.locator(".content-area").boundingBox();
      assert.ok(toolbar.y >= canvas.y + canvas.height - 1);
      assert.ok(
        (await page.locator(".page-heading").boundingBox()).height <= 60,
      );
    }
    await page.screenshot({
      path: `test-results/i18n-${mobile ? "android" : "windows"}-en.png`,
    });
    await page.reload();
    await expect(
      page.getByRole("combobox", { name: "Language", exact: true }),
    ).toHaveValue("en");
    await expect(
      page.getByText("Saved locally", { exact: true }),
    ).toBeVisible();
    assert.deepEqual(await snapshot(page), original);
    await context.close();
    console.log(
      `${mobile ? "Android portrait bridge simulation" : "Windows viewport"}: bilingual UI, persistence, data/layout unchanged, editor, help, collection and import errors passed.`,
    );
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
