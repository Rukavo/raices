import {
  buildLayout,
  CARD_HEIGHT,
  CARD_WIDTH,
  type TreeLayout,
} from "./layout";
import { validateTree, type FamilyTree } from "./model";
import type { Point } from "./routing";

const GAP = 56;
const STEP = CARD_WIDTH + GAP;

/** Capture rendered coordinates, including legacy preferences, without mutating the tree. */
export function rememberPositions(
  tree: FamilyTree,
  layout = buildLayout(tree),
): FamilyTree {
  const positions = new Map(
    layout.nodes.map((node) => [node.id, node.position]),
  );
  return {
    ...tree,
    people: tree.people.map((person) => {
      const { layoutOffset, ...rest } = person;
      return { ...rest, layoutPosition: { ...positions.get(person.id)! } };
    }),
  };
}

/** The closest vacant horizontal slot on a fixed row. Ties prefer the right. */
function freeX(desired: number, y: number, occupied: Point[]): number {
  const row = occupied.filter((p) => Math.abs(p.y - y) < CARD_HEIGHT + 24);
  const candidates = [desired, ...row.flatMap((p) => [p.x + STEP, p.x - STEP])];
  candidates.sort(
    (a, b) => Math.abs(a - desired) - Math.abs(b - desired) || b - a,
  );
  return candidates.find((x) =>
    row.every((p) => Math.abs(p.x - x) >= STEP - 0.001),
  )!;
}

export function placeNewRelative(
  before: FamilyTree,
  next: FamilyTree,
  personId: string,
  relation: string,
  referenceId: string,
): FamilyTree {
  const layout = buildLayout(before);
  const remembered = rememberPositions(before, layout);
  const positions = new Map(
    remembered.people.map((p) => [p.id, p.layoutPosition!]),
  );
  const reference = positions.get(referenceId);
  const rows = [...new Set([...positions.values()].map((p) => p.y))].sort(
    (a, b) => a - b,
  );
  let desired = reference?.x ?? 40;
  let y = reference?.y ?? rows[0] ?? 34;
  if (reference && relation === "child")
    y =
      rows.find((row) => row > reference.y) ?? reference.y + CARD_HEIGHT + 150;
  else if (reference && relation === "parent")
    y =
      rows.filter((row) => row < reference.y).at(-1) ??
      reference.y - CARD_HEIGHT - 150;
  else if (relation === "none" && positions.size)
    desired =
      Math.max(
        ...[...positions.values()].filter((p) => p.y === y).map((p) => p.x),
      ) + STEP;
  const layoutPosition = { x: freeX(desired, y, [...positions.values()]), y };
  const result = {
    ...next,
    people: next.people.map((person) => ({
      ...person,
      layoutOffset: undefined,
      layoutPosition:
        person.id === personId ? layoutPosition : positions.get(person.id),
    })),
  };
  validateTree(result);
  return result;
}

/** Move only the selection by one common delta. Snap collisions as a rigid group. */
export function groupDelta(
  layout: TreeLayout,
  ids: Set<string>,
  desired: number,
): number {
  if (!Number.isFinite(desired)) return 0;
  const moving = layout.nodes.filter((n) => ids.has(n.id));
  const stationary = layout.nodes.filter((n) => !ids.has(n.id));
  if (!moving.length) return 0;
  let intervals: { left: number; right: number }[] = [];
  for (const node of moving)
    for (const other of stationary)
      if (Math.abs(node.position.y - other.position.y) < CARD_HEIGHT + 24)
        intervals.push({
          left: other.position.x - node.position.x - STEP,
          right: other.position.x - node.position.x + STEP,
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
  const delta = groupDelta(layout, ids, desired);
  if (!delta) return tree;
  const remembered = rememberPositions(tree, layout);
  const result = {
    ...remembered,
    people: remembered.people.map((p) =>
      ids.has(p.id)
        ? {
            ...p,
            layoutPosition: {
              x: p.layoutPosition!.x + delta,
              y: p.layoutPosition!.y,
            },
          }
        : p,
    ),
  };
  validateTree(result);
  return result;
}
