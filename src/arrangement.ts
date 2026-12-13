import { buildLayout, layoutSize, type TreeLayout } from "./layout";
import { validateTree, type FamilyTree, type TreeOrientation } from "./model";
import {
  automaticPosition,
  layoutPoint,
  orientationOf,
  orientations,
  positionField,
} from "./layoutAxes";
import type { Point } from "./routing";

const GAP = 56;

/** Capture rendered coordinates, including legacy preferences, without mutating the tree. */
export function rememberPositions(
  tree: FamilyTree,
  layout = buildLayout(tree),
): FamilyTree {
  const positions = new Map(
    layout.nodes.map((node) => [node.id, node.position]),
  );
  const orientation = orientationOf(tree);
  const key = positionField(orientation);
  return {
    ...tree,
    people: tree.people.map((person) => ({
      ...automaticPosition(person, orientation),
      [key]: { ...positions.get(person.id)! },
    })),
  };
}

/** The closest vacant horizontal slot on a fixed row. Ties prefer the right. */
function freeX(
  desired: number,
  y: number,
  occupied: Point[],
  width: number,
  height: number,
): number {
  const step = width + GAP;
  const row = occupied.filter((p) => Math.abs(p.y - y) < height + 24);
  const candidates = [desired, ...row.flatMap((p) => [p.x + step, p.x - step])];
  candidates.sort(
    (a, b) => Math.abs(a - desired) - Math.abs(b - desired) || b - a,
  );
  return candidates.find((x) =>
    row.every((p) => Math.abs(p.x - x) >= step - 0.001),
  )!;
}

export function placeNewRelative(
  before: FamilyTree,
  next: FamilyTree,
  personId: string,
  relation: string,
  referenceId: string,
): FamilyTree {
  let result = next;
  for (const orientation of orientations)
    result = placeInOrientation(
      before,
      result,
      personId,
      relation,
      referenceId,
      orientation,
    );
  validateTree(result);
  return result;
}

function placeInOrientation(
  before: FamilyTree,
  next: FamilyTree,
  personId: string,
  relation: string,
  referenceId: string,
  orientation: TreeOrientation,
): FamilyTree {
  const layout = buildLayout({ ...before, orientation });
  const { width, height } = layoutSize(orientation);
  const key = positionField(orientation);
  const positions = new Map(
    layout.nodes.map((node) => [
      node.id,
      layoutPoint(node.position, orientation),
    ]),
  );
  const reference = positions.get(referenceId);
  const rows = [...new Set([...positions.values()].map((p) => p.y))].sort(
    (a, b) => a - b,
  );
  let desired = reference?.x ?? 40;
  let y = reference?.y ?? rows[0] ?? 34;
  if (reference && relation === "child")
    y = rows.find((row) => row > reference.y) ?? reference.y + height + 150;
  else if (reference && relation === "parent")
    y =
      rows.filter((row) => row < reference.y).at(-1) ??
      reference.y - height - 150;
  else if (relation === "none" && positions.size)
    desired =
      Math.max(
        ...[...positions.values()].filter((p) => p.y === y).map((p) => p.x),
      ) +
      width +
      GAP;
  positions.set(personId, {
    x: freeX(desired, y, [...positions.values()], width, height),
    y,
  });
  return {
    ...next,
    people: next.people.map((person) => ({
      ...automaticPosition(person, orientation),
      [key]: layoutPoint(positions.get(person.id)!, orientation),
    })),
  };
}

/** Move only the selection by one common delta. Snap collisions as a rigid group. */
export function groupDelta(
  layout: TreeLayout,
  ids: Set<string>,
  desired: number,
  orientation: TreeOrientation = "vertical",
): number {
  if (!Number.isFinite(desired)) return 0;
  const { width, height } = layoutSize(orientation);
  const step = width + GAP;
  const nodes = layout.nodes.map((n) => ({
    id: n.id,
    position: layoutPoint(n.position, orientation),
  }));
  const moving = nodes.filter((n) => ids.has(n.id));
  const stationary = nodes.filter((n) => !ids.has(n.id));
  if (!moving.length) return 0;
  let intervals: { left: number; right: number }[] = [];
  for (const node of moving)
    for (const other of stationary)
      if (Math.abs(node.position.y - other.position.y) < height + 24)
        intervals.push({
          left: other.position.x - node.position.x - step,
          right: other.position.x - node.position.x + step,
        });
  intervals.sort((a, b) => a.left - b.left);
  const merged: typeof intervals = [];
  for (const interval of intervals) {
    const previous = merged.at(-1);
    if (previous && interval.left < previous.right - 0.001)
      previous.right = Math.max(previous.right, interval.right);
    else merged.push({ ...interval });
  }
  const collision = merged.find(
    (i) => desired > i.left + 0.001 && desired < i.right - 0.001,
  );
  const delta = collision
    ? desired - collision.left < collision.right - desired
      ? collision.left
      : collision.right
    : desired;
  // Use a shared bound; clamping people separately would distort the group.
  if (moving.some((n) => Math.abs(n.position.x + delta) > 1000000)) return 0;
  return delta;
}

export function movePeople(
  tree: FamilyTree,
  ids: Set<string>,
  desired: number,
): FamilyTree {
  const layout = buildLayout(tree);
  const orientation = orientationOf(tree);
  const key = positionField(orientation);
  const delta = groupDelta(layout, ids, desired, orientation);
  if (!delta) return tree;
  const remembered = rememberPositions(tree, layout);
  const result = {
    ...remembered,
    people: remembered.people.map((p) => {
      if (!ids.has(p.id)) return p;
      const { x, y } = layoutPoint(p[key]!, orientation);
      return { ...p, [key]: layoutPoint({ x: x + delta, y }, orientation) };
    }),
  };
  validateTree(result);
  return result;
}
