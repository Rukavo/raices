import { describe, expect, it } from "vitest";
import { treeFromSelection, addSelectionToTree } from "./selection";
import { demoTree } from "./demo";
import { emptyPerson, emptyTree, validateTree } from "./model";
import { buildLayout, CARD_WIDTH } from "./layout";
import { createBackup, readBackup } from "./backup";

describe("Independent selection trees", () => {
  it("copies only selected people and internal links, preserving records, photos and positions", () => {
    const source = demoTree();
    source.viewMode = "classic";
    const mateo = source.people.find((p) => p.id === "mateo")!;
    mateo.photo = "data:image/png;base64,AAAA";
    mateo.extras = { source: "Family notebook" };
    const before = JSON.stringify(source);
    const selection = treeFromSelection(
      source,
      new Set(["mateo", "sofia", "olivia"]),
      "Mi rama",
    );
    expect(selection.id).not.toBe(source.id);
    expect(selection.title).toBe("Mi rama");
    expect(selection.isDemo).toBe(false);
    expect(selection.people.map((p) => p.id)).toEqual([
      "mateo",
      "sofia",
      "olivia",
    ]);
    expect(selection.people[0].parents).toEqual([]);
    expect(selection.people[2].parents).toEqual(["mateo", "sofia"]);
    expect(selection.people[0].photo).toBe(mateo.photo);
    expect(selection.people[0].extras).toEqual(mateo.extras);
    expect(selection.viewMode).toBe("classic");
    expect(selection.partnerships).toHaveLength(1);
    const originalPositions = new Map(
      buildLayout(source).nodes.map((n) => [n.id, n.position]),
    );
    for (const node of buildLayout(selection).nodes)
      expect(node.position).toEqual(originalPositions.get(node.id));
    selection.people[0].extras.source = "Changed";
    selection.people[2].parents.pop();
    selection.partnerships[0].notes = "Changed";
    expect(JSON.stringify(source)).toBe(before);
  });
  it("supports arbitrary disconnected selections and a partial parent pair", () => {
    const selection = treeFromSelection(
      demoTree(),
      new Set(["antonio", "sofia", "olivia"]),
    );
    validateTree(selection);
    expect(selection.people.find((p) => p.id === "olivia")!.parents).toEqual([
      "sofia",
    ]);
    expect(selection.partnerships).toEqual([]);
    expect(() => treeFromSelection(demoTree(), new Set())).toThrow(
      /Selecciona/,
    );
    expect(() => treeFromSelection(demoTree(), new Set(["missing"]))).toThrow(
      /Selecciona/,
    );
    expect(() =>
      treeFromSelection(demoTree(), new Set(["mateo"]), " "),
    ).toThrow(/nombre/);
  });
  it("round trips an independent tree with its own identity through ZIP", async () => {
    const selection = treeFromSelection(
      demoTree(),
      new Set(["mateo", "sofia", "olivia"]),
      "Rama independiente",
    );
    expect(await readBackup(await createBackup(selection))).toEqual(selection);
  });
});

describe("Adding a selection to another collection tree", () => {
  it("preserves the target and its placement while adding a separate group without overlaps", () => {
    const target = emptyTree("Destino");
    target.people = [
      { ...emptyPerson("target-parent"), name: "Parent" },
      {
        ...emptyPerson("target-child"),
        name: "Child",
        parents: ["target-parent"],
      },
    ];
    const selection = treeFromSelection(
      demoTree(),
      new Set(["mateo", "sofia", "olivia"]),
    );
    const before = JSON.stringify(target),
      originalSelection = JSON.stringify(selection);
    const positions = new Map(
      buildLayout(target).nodes.map((n) => [n.id, n.position]),
    );
    const result = addSelectionToTree(target, selection);
    expect(result.id).toBe(target.id);
    expect(result.title).toBe(target.title);
    expect(result.people).toHaveLength(5);
    expect(result.partnerships).toEqual(selection.partnerships);
    const nodes = buildLayout(result).nodes;
    for (const node of nodes.filter((n) => positions.has(n.id)))
      expect(node.position).toEqual(positions.get(node.id));
    const right = Math.max(
      ...[...positions.values()].map((p) => p.x + CARD_WIDTH),
    );
    for (const node of nodes.filter((n) => !positions.has(n.id)))
      expect(node.position.x).toBeGreaterThan(right);
    expect(JSON.stringify(target)).toBe(before);
    expect(JSON.stringify(selection)).toBe(originalSelection);
  });
  it("adds to an empty tree and rejects duplicate IDs before modifying either tree", () => {
    const source = demoTree();
    const selection = treeFromSelection(source, new Set(["mateo", "sofia"]));
    const result = addSelectionToTree(emptyTree("Vacío"), selection);
    expect(result.people).toEqual(selection.people);
    expect(result.partnerships).toEqual(selection.partnerships);
    const before = JSON.stringify(source);
    expect(() => addSelectionToTree(source, selection)).toThrow(
      /identificadores/,
    );
    expect(JSON.stringify(source)).toBe(before);
  });
});
