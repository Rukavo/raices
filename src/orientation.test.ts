import { describe, expect, it } from "vitest";
import { movePeople } from "./arrangement";
import { createBackup, readBackup } from "./backup";
import { demoTree } from "./demo";
import { addRelatedPerson } from "./familyActions";
import { buildLayout, CARD_WIDTH, CARD_HEIGHT } from "./layout";
import { automaticPosition } from "./layoutAxes";
import {
  emptyPerson,
  validateTree,
  type FamilyTree,
  type TreeOrientation,
} from "./model";
import type { FamilyRoute, MarriageRoute } from "./routing";
import { addSelectionToTree, treeFromSelection } from "./selection";

const coords = (tree: FamilyTree, orientation: TreeOrientation) =>
  Object.fromEntries(
    buildLayout({ ...tree, orientation }).nodes.map((n) => [n.id, n.position]),
  );

describe("Horizontal tree orientation", () => {
  it("uses upright cards, left-to-right ancestry and vertical spouse connections", () => {
    const tree = { ...demoTree(), orientation: "horizontal" as const };
    const layout = buildLayout(tree);
    const positions = coords(tree, "horizontal");
    for (const person of tree.people)
      for (const parent of person.parents)
        expect(positions[person.id].x).toBeGreaterThan(
          positions[parent].x + CARD_WIDTH,
        );
    for (const node of layout.nodes) {
      expect(node.width).toBe(CARD_WIDTH);
      expect(node.height).toBe(CARD_HEIGHT);
    }
    const couple = layout.edges.find((e) => e.id === "partner:mateo-sofia")!;
    const [from, to] = (couple.data!.route as MarriageRoute).points;
    expect(positions.mateo.x).toBe(positions.sofia.x);
    expect(from.x).toBe(to.x);
    expect(to.y).toBeGreaterThan(from.y);
    expect(couple.sourceHandle).toBe("bottom");
    const edge = layout.edges.find(
      (e) => e.type === "family" && e.target === "olivia",
    )!;
    const route = edge.data!.route as FamilyRoute;
    expect(edge.sourceHandle).toBe("right");
    expect(edge.targetHandle).toBe("left");
    expect(
      route.paths.some(([a]) => a.x === positions.mateo.x + CARD_WIDTH),
    ).toBe(true);
    expect(
      route.paths.some((path) => path.at(-1)!.x === positions.olivia.x),
    ).toBe(true);
  });

  it("moves each orientation independently and keeps both when adding a relative or restoring ZIP", async () => {
    const demo = demoTree();
    const verticalTree = movePeople(demo, new Set(["mateo", "sofia"]), -70);
    const beforeVertical = coords(verticalTree, "vertical");
    const beforeHorizontal = coords(demo, "horizontal");
    expect(coords(verticalTree, "horizontal")).toEqual(beforeHorizontal);
    const moved = movePeople(
      { ...verticalTree, orientation: "horizontal" },
      new Set(["mateo", "sofia"]),
      -75,
    );
    const afterHorizontal = coords(moved, "horizontal");
    expect(afterHorizontal.mateo).toEqual({
      x: beforeHorizontal.mateo.x,
      y: beforeHorizontal.mateo.y - 75,
    });
    expect(afterHorizontal.sofia.y).toBe(beforeHorizontal.sofia.y - 75);
    expect(coords(moved, "vertical")).toEqual(beforeVertical);
    const extended = addRelatedPerson(
      moved,
      { ...emptyPerson("relative"), name: "Relative" },
      "child",
      "mateo",
    );
    for (const [orientation, reference] of [
      ["vertical", beforeVertical],
      ["horizontal", afterHorizontal],
    ] as const) {
      const positions = coords(extended, orientation);
      const axis = orientation === "vertical" ? "y" : "x";
      expect(positions.relative[axis]).toBeGreaterThan(positions.mateo[axis]);
      delete positions.relative;
      expect(positions).toEqual(reference);
    }
    const restored = await readBackup(await createBackup(extended));
    expect(restored.orientation).toBe("horizontal");
    expect(coords(restored, "vertical")).toEqual(coords(extended, "vertical"));
    expect(coords(restored, "horizontal")).toEqual(
      coords(extended, "horizontal"),
    );
    const reset = {
      ...restored,
      people: restored.people.map((p) => automaticPosition(p, "horizontal")),
    };
    expect(coords(reset, "vertical")).toEqual(coords(restored, "vertical"));
    expect(restored.people[0].horizontalLayoutPosition).toBeDefined();
    expect(() =>
      validateTree({
        ...restored,
        people: [
          {
            ...restored.people[0],
            horizontalLayoutPosition: { x: Infinity, y: 0 },
          },
        ],
      }),
    ).toThrow();
  });

  it("copies both arrangements with a selection and preserves both layouts in its destination", () => {
    const source = { ...demoTree(), orientation: "horizontal" as const };
    const copy = treeFromSelection(
      source,
      new Set(["mateo", "sofia", "olivia"]),
    );
    expect(copy.orientation).toBe("horizontal");
    for (const orientation of ["vertical", "horizontal"] as const) {
      const original = coords(source, orientation);
      for (const [id, position] of Object.entries(coords(copy, orientation)))
        expect(position).toEqual(original[id]);
    }
    const target = {
      ...demoTree(),
      people: [{ ...emptyPerson("existing"), name: "Existing" }],
      partnerships: [],
    };
    const combined = addSelectionToTree(target, copy);
    for (const orientation of ["vertical", "horizontal"] as const)
      expect(coords(combined, orientation).existing).toEqual(
        coords(target, orientation).existing,
      );
  });
});
