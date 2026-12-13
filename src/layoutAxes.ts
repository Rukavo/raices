import type { FamilyTree, Person, TreeOrientation } from "./model";
import type { Point } from "./routing";

export const orientations = ["vertical", "horizontal"] as const;
export const orientationOf = (tree: FamilyTree) =>
  tree.orientation ?? "vertical";
export const positionField = (orientation: TreeOrientation) =>
  orientation === "horizontal" ? "horizontalLayoutPosition" : "layoutPosition";

// The routing plane always puts siblings along x and generations along y.
// In the horizontal view we swap axes, including the card dimensions, before routing.
export function layoutPoint(point: Point, orientation: TreeOrientation): Point {
  return orientation === "horizontal" ? { x: point.y, y: point.x } : point;
}

export function automaticPosition(
  person: Person,
  orientation: TreeOrientation,
): Person {
  if (orientation === "horizontal")
    return { ...person, horizontalLayoutPosition: undefined };
  return { ...person, layoutPosition: undefined, layoutOffset: undefined };
}
