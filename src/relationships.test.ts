import { describe, expect, it } from "vitest";
import fs from "node:fs";
import {
  branchOf,
  emptyPerson,
  emptyTree,
  validateTree,
  type FamilyTree,
} from "./model";
import { demoTree } from "./demo";
import { addRelatedPerson } from "./familyActions";
import { movePeople } from "./arrangement";
import { buildLayout, CARD_HEIGHT, CARD_WIDTH } from "./layout";
import { importRows } from "./import";
import type { Point, FamilyRoute, MarriageRoute } from "./routing";

describe("Exploring a person's branch", () => {
  it("includes siblings alongside existing ancestors, descendants and partners", () => {
    const tree = demoTree();
    const snapshot = JSON.stringify(tree);
    expect([...branchOf("mateo", tree)].sort()).toEqual(
      [
        "antonio",
        "carmen",
        "clara",
        "elena",
        "isabel",
        "javier",
        "manuel",
        "mateo",
        "nicolas",
        "olivia",
        "sofia",
      ].sort(),
    );
    expect(JSON.stringify(tree)).toBe(snapshot);
  });
  it("includes half-siblings through either known progenitor without inferring links between unknown parents", () => {
    const tree = emptyTree();
    tree.people = [
      emptyPerson("p1"),
      emptyPerson("p2"),
      { ...emptyPerson("reference"), parents: ["p1", "p2"] },
      { ...emptyPerson("full"), parents: ["p1", "p2"] },
      { ...emptyPerson("half1"), parents: ["p1"] },
      { ...emptyPerson("half2"), parents: ["p2"] },
      emptyPerson("unknown"),
    ];
    validateTree(tree);
    expect([...branchOf("reference", tree)].sort()).toEqual(
      ["p1", "p2", "reference", "full", "half1", "half2"].sort(),
    );
    expect([...branchOf("half1", tree)].sort()).toEqual(
      ["half1", "p1", "reference", "full"].sort(),
    );
    expect([...branchOf("unknown", tree)]).toEqual(["unknown"]);
    expect(branchOf("missing", tree).size).toBe(0);
  });
  it("adds siblings and their partners without expanding to their descendants", () => {
    const ids = branchOf("javier", demoTree());
    expect(ids.has("lucia")).toBe(true);
    expect(ids.has("pablo")).toBe(true);
    expect(ids.has("leo")).toBe(false);
    expect(ids.has("olivia")).toBe(true);
    expect(ids.has("nicolas")).toBe(true);
  });
});

describe("Adding siblings", () => {
  it("copies both parents without mutating either the reference or the input person", () => {
    const original = demoTree();
    const person = { ...emptyPerson("new-sibling"), name: "Emma" };
    const result = addRelatedPerson(original, person, "sibling", "mateo");
    const added = result.people.find((p) => p.id === person.id)!;
    expect(added.parents).toEqual(["javier", "isabel"]);
    expect(added.parents).not.toBe(
      original.people.find((p) => p.id === "mateo")!.parents,
    );
    expect(person.parents).toEqual([]);
    expect(original.people).toHaveLength(14);
    expect(result.partnerships).toEqual(original.partnerships);
    const layout = buildLayout(result);
    const family = layout.families.find((f) => f.children.includes(person.id))!;
    expect(family.children).toEqual(
      expect.arrayContaining(["mateo", "clara", person.id]),
    );
    expect(layout.levels.get(person.id)).toBe(layout.levels.get("mateo"));
  });
  it("copies a single known progenitor and rejects an unidentified sibling relationship", () => {
    const tree = demoTree();
    tree.people.find((p) => p.id === "mateo")!.parents = ["javier"];
    expect(
      addRelatedPerson(
        tree,
        { ...emptyPerson("new"), name: "Emma" },
        "sibling",
        "mateo",
      ).people.at(-1)!.parents,
    ).toEqual(["javier"]);
    expect(() =>
      addRelatedPerson(tree, emptyPerson("new"), "sibling", "antonio"),
    ).toThrow(/progenitores registrados/);
    expect(() =>
      addRelatedPerson(tree, emptyPerson("new"), "sibling", "missing"),
    ).toThrow(/referencia/);
    expect(tree.people).toHaveLength(14);
  });
});

type Segment = { a: Point; b: Point; family: string };
function segments(routes: FamilyRoute[]): Segment[] {
  return routes.flatMap((route) =>
    route.paths.flatMap((path) =>
      path.slice(1).map((b, i) => ({ a: path[i], b, family: route.id })),
    ),
  );
}
function entersCard(a: Point, b: Point, left: number, top: number): boolean {
  const epsilon = 0.001;
  const right = left + CARD_WIDTH;
  const bottom = top + CARD_HEIGHT;
  if (Math.abs(a.x - b.x) < epsilon)
    return (
      a.x > left + epsilon &&
      a.x < right - epsilon &&
      Math.max(Math.min(a.y, b.y), top + epsilon) <
        Math.min(Math.max(a.y, b.y), bottom - epsilon)
    );
  if (Math.abs(a.y - b.y) < epsilon)
    return (
      a.y > top + epsilon &&
      a.y < bottom - epsilon &&
      Math.max(Math.min(a.x, b.x), left + epsilon) <
        Math.min(Math.max(a.x, b.x), right - epsilon)
    );
  return Array.from({ length: 49 }, (_, i) => (i + 1) / 50).some((t) => {
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t;
    return (
      x > left + epsilon &&
      x < right - epsilon &&
      y > top + epsilon &&
      y < bottom - epsilon
    );
  });
}
function checkRoutes(tree: FamilyTree) {
  validateTree(tree);
  const layout = buildLayout(tree);
  const lines = segments(layout.families);
  for (const family of layout.families) {
    expect(
      family.children.every(
        (id) =>
          JSON.stringify(
            [...tree.people.find((p) => p.id === id)!.parents].sort(),
          ) === JSON.stringify(family.parents),
      ),
    ).toBe(true);
    for (const child of family.children)
      for (const parent of family.parents)
        expect(layout.levels.get(parent)!).toBeLessThan(
          layout.levels.get(child)!,
        );
  }
  expect(layout.families.flatMap((f) => f.children).sort()).toEqual(
    tree.people
      .filter((p) => p.parents.length)
      .map((p) => p.id)
      .sort(),
  );
  for (const line of lines) {
    expect(line.a.x === line.b.x || line.a.y === line.b.y).toBe(true);
    for (const node of layout.nodes)
      expect(
        entersCard(line.a, line.b, node.position.x, node.position.y),
        `${line.family} crosses ${node.id}`,
      ).toBe(false);
  }
  for (let i = 0; i < lines.length; i++)
    for (let j = i + 1; j < lines.length; j++) {
      const a = lines[i],
        b = lines[j];
      if (a.family === b.family) continue;
      const horizontal =
        a.a.y === a.b.y && b.a.y === b.b.y && Math.abs(a.a.y - b.a.y) < 0.001;
      const vertical =
        a.a.x === a.b.x && b.a.x === b.b.x && Math.abs(a.a.x - b.a.x) < 0.001;
      if (horizontal || vertical) {
        const coord = horizontal ? "x" : "y";
        const overlap =
          Math.min(
            Math.max(a.a[coord], a.b[coord]),
            Math.max(b.a[coord], b.b[coord]),
          ) -
          Math.max(
            Math.min(a.a[coord], a.b[coord]),
            Math.min(b.a[coord], b.b[coord]),
          );
        expect(
          overlap,
          `${a.family} shares a line with ${b.family}`,
        ).toBeLessThanOrEqual(0.001);
      }
    }
  for (const edge of layout.edges.filter((e) => e.type === "partnership")) {
    const route = edge.data!.route as MarriageRoute;
    for (let i = 1; i < route.points.length; i++)
      for (const node of layout.nodes)
        expect(
          entersCard(
            route.points[i - 1],
            route.points[i],
            node.position.x,
            node.position.y,
          ),
          `Partnership ${edge.id} crosses ${node.id}`,
        ).toBe(false);
  }
  return layout;
}
describe("Separated family routing", () => {
  it("fits extra connection lanes between fixed rows without moving or crossing cards", () => {
    let tree = demoTree();
    for (let i = 0; i < 12; i++) {
      tree = addRelatedPerson(
        tree,
        { ...emptyPerson(`partner-${i}`), name: `Partner ${i}` },
        "partner",
        "clara",
      );
      tree = addRelatedPerson(
        tree,
        { ...emptyPerson(`child-${i}`), name: `Child ${i}` },
        "child",
        `partner-${i}`,
      );
    }
    checkRoutes(tree);
  });
  it("keeps routes off stationary cards after insertions and group moves", () => {
    let tree = demoTree();
    for (const [id, relation, reference] of [
      ["new-child", "child", "mateo"],
      ["new-parent", "parent", "antonio"],
      ["new-sibling", "sibling", "mateo"],
      ["new-partner", "partner", "clara"],
    ] as const) {
      tree = addRelatedPerson(
        tree,
        { ...emptyPerson(id), name: id },
        relation,
        reference,
      );
      checkRoutes(tree);
    }
    checkRoutes(movePeople(tree, new Set(["mateo", "sofia", "olivia"]), -400));
  });
  it("reroutes safely after moving relatives out of their automatic order", () => {
    const tree = demoTree();
    tree.people.find((p) => p.id === "mateo")!.layoutOffset = 800;
    tree.people.find((p) => p.id === "carmen")!.layoutOffset = -650;
    checkRoutes(tree);
  });
  it("bundles siblings, preserves generations and keeps unrelated lines off one another", () => {
    checkRoutes(demoTree());
  });
  it("separates multiple marriages, shared parents and single-parent families", () => {
    const tree = emptyTree();
    tree.people = ["a", "b", "c", "ab1", "ab2", "ac", "only-a"].map((id) => ({
      ...emptyPerson(id),
      name: id,
    }));
    tree.people.find((p) => p.id === "ab1")!.parents = ["a", "b"];
    tree.people.find((p) => p.id === "ab2")!.parents = ["a", "b"];
    tree.people.find((p) => p.id === "ac")!.parents = ["a", "c"];
    tree.people.find((p) => p.id === "only-a")!.parents = ["a"];
    tree.partnerships = [
      { id: "ab", a: "a", b: "b", status: "divorced", date: {}, notes: "" },
      { id: "ac", a: "a", b: "c", status: "married", date: {}, notes: "" },
    ];
    const layout = checkRoutes(tree);
    expect(layout.families).toHaveLength(3);
  });
  it("routes links that skip generations around cards, keeping marriages on the other side", () => {
    const tree = emptyTree();
    tree.people = ["a", "b", "c", "d", "e", "f", "g"].map((id) => ({
      ...emptyPerson(id),
      name: id,
    }));
    tree.people.find((p) => p.id === "c")!.parents = ["a"];
    tree.people.find((p) => p.id === "d")!.parents = ["c"];
    tree.people.find((p) => p.id === "e")!.parents = ["b"];
    tree.people.find((p) => p.id === "f")!.parents = ["e"];
    tree.people.find((p) => p.id === "g")!.parents = ["c", "f"];
    tree.partnerships = [
      { id: "cf", a: "c", b: "f", status: "married", date: {}, notes: "" },
      { id: "ed", a: "e", b: "d", status: "partner", date: {}, notes: "" },
    ];
    checkRoutes(tree);
  });
  it.skipIf(!fs.existsSync(".private/reference.xlsx"))(
    "keeps every source-workbook family separate without crossing any card",
    async () => {
      const XLSX = await import("xlsx");
      const workbook = XLSX.read(fs.readFileSync(".private/reference.xlsx"), {
        type: "buffer",
      });
      const rows = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets.Family, {
        header: 1,
        defval: null,
      });
      checkRoutes(importRows(rows, "Familia").tree);
    },
  );
});
