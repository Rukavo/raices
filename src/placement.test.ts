import { describe, expect, it } from "vitest";
import { buildLayout, CARD_WIDTH } from "./layout";
import { demoTree } from "./demo";
import { validateTree, viewModes } from "./model";
import { createBackup, readBackup } from "./backup";
import { previewFamily } from "./dragPreview";
import { classicBranch, organicPath } from "./graphAppearance";

describe("Position preferences", () => {
  it("honours the direction of a drop while preserving generations and spacing", () => {
    const tree = demoTree(),
      before = buildLayout(tree);
    tree.people.find((p) => p.id === "mateo")!.layoutOffset = 700;
    const after = buildLayout(tree),
      moved = after.nodes.find((n) => n.id === "mateo")!;
    expect(moved.position.x).toBeGreaterThan(
      before.nodes.find((n) => n.id === "mateo")!.position.x + 400,
    );
    expect([...after.levels]).toEqual([...before.levels]);
    for (let i = 0; i < after.nodes.length; i++)
      for (let j = i + 1; j < after.nodes.length; j++)
        if (
          after.levels.get(after.nodes[i].id) ===
          after.levels.get(after.nodes[j].id)
        )
          expect(
            Math.abs(after.nodes[i].position.x - after.nodes[j].position.x),
          ).toBeGreaterThanOrEqual(CARD_WIDTH + 55.99);
    expect(after.basePositions.get("mateo")!.x).toBe(
      before.basePositions.get("mateo")!.x,
    );
  });
  it("supports multiple competing preferences and moves cards back with reset", () => {
    const tree = demoTree(),
      before = buildLayout(tree);
    tree.people.find((p) => p.id === "mateo")!.layoutOffset = 900;
    tree.people.find((p) => p.id === "clara")!.layoutOffset = -600;
    const placed = buildLayout(tree);
    expect(placed.nodes.find((n) => n.id === "clara")!.position.x).toBeLessThan(
      placed.nodes.find((n) => n.id === "mateo")!.position.x,
    );
    for (const p of tree.people) delete p.layoutOffset;
    expect(buildLayout(tree).nodes.map((n) => n.position)).toEqual(
      before.nodes.map((n) => n.position),
    );
  });
  it("rejects malformed position and style preferences without breaking old trees", () => {
    const old = demoTree();
    validateTree(old);
    const invalid = demoTree();
    invalid.people[0].layoutOffset = Infinity;
    expect(() => validateTree(invalid)).toThrow(/posición/);
    invalid.people[0].layoutOffset = NaN;
    expect(() => validateTree(invalid)).toThrow(/posición/);
    invalid.people[0].layoutOffset = 1000001;
    expect(() => validateTree(invalid)).toThrow(/posición/);
    const style = demoTree();
    Object.assign(style, { viewMode: "unknown" });
    expect(() => validateTree(style)).toThrow(/visualización/);
  });
  it.each(viewModes)(
    "keeps %s and both layouts in a portable ZIP",
    async (mode) => {
      const tree = demoTree();
      tree.viewMode = mode;
      tree.people[3].layoutOffset = -320;
      tree.people[4].layoutPosition = { x: 138, y: 288 };
      tree.people[4].horizontalLayoutPosition = { x: 392, y: 405 };
      const restored = await readBackup(await createBackup(tree));
      expect(restored.viewMode).toBe(mode);
      expect(restored.people[4]).toEqual(tree.people[4]);
      expect(restored.people[3].layoutOffset).toBe(-320);
      expect(buildLayout(restored).nodes.map((n) => n.position)).toEqual(
        buildLayout(tree).nodes.map((n) => n.position),
      );
    },
  );
  it("keeps backups from before styles were introduced readable", async () => {
    const old = demoTree();
    const restoredOld = await readBackup(await createBackup(old));
    expect(restoredOld.viewMode).toBeUndefined();
  });
  it.each(["vertical", "horizontal"] as const)(
    "rounds %s branches without moving any route or junction",
    (orientation) => {
      const layout = buildLayout({ ...demoTree(), orientation });
      const original = structuredClone(layout.families);
      for (const route of layout.families) {
        const { path } = classicBranch(route);
        expect(path).not.toMatch(/NaN|undefined|Infinity/);
        for (const { x, y } of route.dots) expect(path).toContain(`${x} ${y}`);
        expect(path).toContain("Q");
      }
      expect(layout.families).toEqual(original);
    },
  );
  it("keeps preview connections attached without mutating the automatic layout", () => {
    const layout = buildLayout(demoTree()),
      family = layout.families.find((f) => f.children.includes("mateo"))!;
    const original = JSON.stringify(family),
      position = layout.nodes.find((n) => n.id === "mateo")!.position;
    const preview = previewFamily(family, "mateo", position, 180, 208, 104);
    expect(JSON.stringify(family)).toBe(original);
    expect(
      preview.paths.some(
        (path) =>
          path.at(-1)!.x === position.x + 104 + 180 &&
          path.at(-1)!.y === position.y,
      ),
    ).toBe(true);
  });
  it("draws continuous rounded branches through the supplied endpoints", () => {
    const path = organicPath([
      [
        { x: 0, y: 0 },
        { x: 30, y: 0 },
        { x: 30, y: 60 },
      ],
    ]);
    expect(path).toContain("M 0 0");
    expect(path).toContain("Q 30 0");
    expect(path).toContain("L 30 60");
  });
});
