import { describe, expect, it } from "vitest";
import { demoTree } from "./demo";
import { buildLayout, CARD_WIDTH } from "./layout";
import { addRelatedPerson, type NewRelation } from "./familyActions";
import { emptyPerson, emptyTree, validateTree, type FamilyTree } from "./model";
import { movePeople } from "./arrangement";
import { createBackup, readBackup } from "./backup";
import { previewFamilyGroup } from "./dragPreview";

const coordinates = (tree: FamilyTree) =>
  new Map(buildLayout(tree).nodes.map((n) => [n.id, n.position]));
const person = (id: string) => ({ ...emptyPerson(id), name: id });
function noOverlap(tree: FamilyTree) {
  const nodes = buildLayout(tree).nodes;
  for (const node of nodes)
    for (const other of nodes)
      if (node.id !== other.id && node.position.y === other.position.y)
        expect(
          Math.abs(node.position.x - other.position.x),
        ).toBeGreaterThanOrEqual(CARD_WIDTH + 55.99);
}

describe("Stable arrangements", () => {
  it.each<NewRelation>([
    "none",
    "child",
    "parent",
    "sibling",
    "partner",
    "married",
  ])(
    "adds a %s without changing any existing coordinate or input record",
    (relation) => {
      const tree = demoTree();
      tree.people[0].layoutOffset = -300;
      const original = JSON.stringify(tree);
      const before = coordinates(tree);
      const referenceId = relation === "parent" ? "sofia" : "mateo";
      const next = addRelatedPerson(tree, person("new"), relation, referenceId);
      const after = coordinates(next);
      for (const [id, position] of before)
        expect(after.get(id), id).toEqual(position);
      const added = after.get("new")!,
        reference = before.get(referenceId)!;
      if (relation === "child") expect(added.y).toBeGreaterThan(reference.y);
      else if (relation === "parent") expect(added.y).toBeLessThan(reference.y);
      else if (relation !== "none") expect(added.y).toBe(reference.y);
      noOverlap(next);
      expect(JSON.stringify(tree)).toBe(original);
    },
  );
  it("adds a first person and ancestors above the top row without shifting that row", () => {
    let tree = addRelatedPerson(emptyTree(), person("first"), "none", "");
    for (let i = 0; i < 8; i++) {
      const before = coordinates(tree);
      tree = addRelatedPerson(
        tree,
        person(`ancestor-${i}`),
        "parent",
        i ? `ancestor-${i - 1}` : "first",
      );
      for (const [id, position] of before)
        expect(coordinates(tree).get(id)).toEqual(position);
    }
    noOverlap(tree);
  });
  it("keeps manually moved people fixed across repeated insertions", () => {
    let tree = movePeople(demoTree(), new Set(["mateo", "sofia"]), -400);
    for (let i = 0; i < 12; i++) {
      const before = coordinates(tree);
      tree = addRelatedPerson(tree, person(`sibling-${i}`), "sibling", "mateo");
      const after = coordinates(tree);
      for (const [id, position] of before)
        expect(after.get(id)).toEqual(position);
      noOverlap(tree);
    }
  });
  it("moves a group across generations as one rigid translation, leaving everyone else fixed", () => {
    const tree = demoTree(),
      before = coordinates(tree);
    const ids = new Set(["antonio", "carmen", "javier", "isabel", "mateo"]);
    const next = movePeople(tree, ids, -700),
      after = coordinates(next);
    const delta = after.get("antonio")!.x - before.get("antonio")!.x;
    expect(delta).not.toBe(0);
    for (const [id, position] of before)
      expect(after.get(id)).toEqual({
        x: position.x + (ids.has(id) ? delta : 0),
        y: position.y,
      });
    noOverlap(next);
  });
  it("finds a collision-free shared delta without pushing other people", () => {
    const tree = demoTree(),
      before = coordinates(tree);
    const ids = new Set(["mateo", "clara"]);
    const next = movePeople(tree, ids, 280),
      after = coordinates(next);
    const delta = after.get("mateo")!.x - before.get("mateo")!.x;
    for (const [id, position] of before)
      expect(after.get(id)).toEqual({
        x: position.x + (ids.has(id) ? delta : 0),
        y: position.y,
      });
    noOverlap(next);
    expect(movePeople(tree, new Set(), 100)).toBe(tree);
    expect(movePeople(tree, ids, NaN)).toBe(tree);
    expect(movePeople(tree, ids, 0)).toBe(tree);
  });
  it("retains exact coordinates and relationships through a ZIP round trip", async () => {
    const tree = movePeople(
      addRelatedPerson(demoTree(), person("new"), "child", "mateo"),
      new Set(["new", "mateo"]),
      -300,
    );
    const restored = await readBackup(await createBackup(tree));
    expect(restored).toEqual(tree);
    expect(coordinates(restored)).toEqual(coordinates(tree));
    for (const layoutPosition of [
      null,
      [],
      { x: NaN, y: 0 },
      { x: 0, y: Infinity },
      { x: "10", y: 0 },
      { x: 0 },
      { x: 1000001, y: 0 },
    ]) {
      const invalid = structuredClone(tree);
      Object.assign(invalid.people[0], { layoutPosition });
      expect(() => validateTree(invalid)).toThrow(/posición/);
    }
  });
  it("moves each selected connection endpoint once even when the group crosses its old positions", () => {
    const layout = buildLayout(demoTree());
    const family = layout.families.find((f) => f.children.includes("mateo"))!;
    const ids = [...family.parents, ...family.children];
    const originals = new Map(
      layout.nodes
        .filter((n) => ids.includes(n.id))
        .map((n) => [n.id, n.position]),
    );
    const snapshot = JSON.stringify(family);
    const preview = previewFamilyGroup(family, originals, 264, 208, 104);
    for (const id of family.children) {
      const before = originals.get(id)!;
      expect(
        preview.paths.some(
          (path) =>
            path.at(-1)!.x === before.x + 104 + 264 &&
            path.at(-1)!.y === before.y,
        ),
      ).toBe(true);
    }
    expect(JSON.stringify(family)).toBe(snapshot);
  });
});
