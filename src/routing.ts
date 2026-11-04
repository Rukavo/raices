import type { FamilyTree } from "./model";

export type Point = { x: number; y: number };
export type FamilyRoute = {
  id: string;
  label: string;
  parents: string[];
  children: string[];
  color: string;
  paths: Point[][];
  dots: Point[];
  labelPosition: Point;
};
export type MarriageRoute = {
  id: string;
  points: Point[];
  labelPosition: Point;
};
type Lane = { level: number; left: number; right: number; lane: number };
type FamilyPlan = {
  route: FamilyRoute;
  spine: number;
  external: boolean;
  sources: (Lane & { people: string[] })[];
  targets: (Lane & { people: string[] })[];
};
const palette = [
  "#387f72",
  "#5576ab",
  "#9a6eaa",
  "#b68146",
  "#548c58",
  "#b36f79",
  "#587c91",
  "#938844",
];
const pt = (x: number, y: number): Point => ({ x, y });
function groupBy<T, K>(values: T[], key: (value: T) => K): Map<K, T[]> {
  const result = new Map<K, T[]>();
  for (const value of values) {
    const group = key(value);
    const list = result.get(group) ?? [];
    list.push(value);
    result.set(group, list);
  }
  return result;
}

/** Assign non-overlapping horizontal intervals to separate tracks. */
function assignLanes(requests: Lane[]): Map<number, number> {
  const counts = new Map<number, number>();
  const byLevel = groupBy(requests, (r) => r.level);
  for (const [level, rows] of byLevel) {
    const ends: number[] = [];
    for (const row of [...rows].sort(
      (a, b) => a.left - b.left || a.right - b.right,
    )) {
      let lane = ends.findIndex((end) => end + 20 < row.left);
      if (lane < 0) {
        lane = ends.length;
        ends.push(row.right);
      } else ends[lane] = row.right;
      row.lane = lane;
    }
    counts.set(level, ends.length);
  }
  return counts;
}

/** Family buses occupy the spaces between rows. Long links use outer rails;
 * marriages use their own zone above the cards. No route crosses a card. */
export function routeFamilies(
  tree: FamilyTree,
  positions: Map<string, Point>,
  levels: Map<string, number>,
  width: number,
  height: number,
  preservePositions = false,
) {
  if (!positions.size)
    return { families: [] as FamilyRoute[], marriages: [] as MarriageRoute[] };
  const familyMap = new Map<
    string,
    { parents: string[]; children: string[] }
  >();
  for (const p of tree.people)
    if (p.parents.length) {
      const parents = [...p.parents].sort();
      const key = JSON.stringify(parents);
      const family = familyMap.get(key) ?? { parents, children: [] };
      family.children.push(p.id);
      familyMap.set(key, family);
    }
  const families = [...familyMap.entries()].sort(([a], [b]) =>
    a.localeCompare(b),
  );
  const memberships = new Map<string, string[]>();
  for (const [key, family] of families)
    for (const parent of family.parents)
      memberships.set(parent, [...(memberships.get(parent) ?? []), key]);
  const sourceX = (id: string, key: string) => {
    const list = memberships.get(id)!;
    return (
      positions.get(id)!.x +
      width / 2 +
      (list.indexOf(key) - (list.length - 1) / 2) *
        Math.min(18, 120 / Math.max(1, list.length - 1))
    );
  };
  const centerX = (id: string) => positions.get(id)!.x + width / 2;
  const maxX = Math.max(...[...positions.values()].map((p) => p.x + width));
  const minX = Math.min(...[...positions.values()].map((p) => p.x));
  let outer = 0;
  const trunkXs = new Map<number, Set<number>>();
  const plans: FamilyPlan[] = families.map(([key, f], index) => {
    const parentLevels = [...new Set(f.parents.map((id) => levels.get(id)!))];
    const external =
      parentLevels.length !== 1 ||
      f.children.some((id) => levels.get(id)! !== parentLevels[0] + 1);
    let spine = external
      ? maxX + 64 + outer++ * 28
      : f.parents.reduce((sum, id) => sum + sourceX(id, key), 0) /
        f.parents.length;
    const used = trunkXs.get(parentLevels[0]) ?? new Set<number>();
    while (!external && [...used].some((x) => Math.abs(x - spine) < 12))
      spine += 14;
    used.add(spine);
    trunkXs.set(parentLevels[0], used);
    const sources = [...groupBy(f.parents, (id) => levels.get(id)!)].map(
      ([level, people]) => ({
        level,
        people,
        left: Math.min(spine, ...people.map((id) => sourceX(id, key))),
        right: Math.max(spine, ...people.map((id) => sourceX(id, key))),
        lane: 0,
      }),
    );
    const targets = [...groupBy(f.children, (id) => levels.get(id)! - 1)].map(
      ([level, people]) => ({
        level,
        people,
        left: Math.min(spine, ...people.map(centerX)),
        right: Math.max(spine, ...people.map(centerX)),
        lane: 0,
      }),
    );
    return {
      route: {
        id: key,
        label: `F${index + 1}`,
        parents: f.parents,
        children: f.children,
        color: palette[index % palette.length],
        paths: [],
        dots: [],
        labelPosition: pt(0, 0),
      },
      spine,
      external,
      sources,
      targets,
    };
  });
  // Keep vertical trunks off every other family's entry and exit columns.
  const placed = new Map<number, number[]>();
  for (const plan of plans.filter((p) => !p.external)) {
    const level = plan.sources[0].level;
    const forbidden = plans
      .filter((other) => other !== plan)
      .flatMap((other) => [
        ...other.sources
          .filter((s) => s.level === level)
          .flatMap((s) => s.people.map((id) => sourceX(id, other.route.id))),
        ...other.targets
          .filter((t) => t.level === level)
          .flatMap((t) => t.people.map(centerX)),
        ...(other.external ? [other.spine] : []),
      ])
      .concat(placed.get(level) ?? []);
    const desired = plan.spine;
    let step = 0;
    while (forbidden.some((x) => Math.abs(x - plan.spine) < 10)) {
      step++;
      plan.spine = desired + Math.ceil(step / 2) * 14 * (step % 2 ? 1 : -1);
    }
    placed.set(level, [...(placed.get(level) ?? []), plan.spine]);
    for (const source of plan.sources) {
      source.left = Math.min(
        plan.spine,
        ...source.people.map((id) => sourceX(id, plan.route.id)),
      );
      source.right = Math.max(
        plan.spine,
        ...source.people.map((id) => sourceX(id, plan.route.id)),
      );
    }
    for (const target of plan.targets) {
      target.left = Math.min(plan.spine, ...target.people.map(centerX));
      target.right = Math.max(plan.spine, ...target.people.map(centerX));
    }
  }
  const sourceCounts = assignLanes(plans.flatMap((p) => p.sources));
  const targetCounts = assignLanes(plans.flatMap((p) => p.targets));
  let marriageRail = 0;
  const marriagesFor = new Map<string, string[]>();
  for (const r of tree.partnerships)
    for (const id of [r.a, r.b])
      marriagesFor.set(id, [...(marriagesFor.get(id) ?? []), r.id]);
  const marriagePort = (personId: string, relationshipId: string) => {
    const list = marriagesFor.get(personId)!;
    const index = list.indexOf(relationshipId);
    return {
      offset:
        (index - (list.length - 1) / 2) *
        Math.min(10, 50 / Math.max(1, list.length - 1)),
      distance: 8 + ((index + 1) * 18) / (list.length + 1),
    };
  };
  const marriagePlans = tree.partnerships.map((r) => {
    const [a, b] =
      positions.get(r.a)!.x <= positions.get(r.b)!.x ? [r.a, r.b] : [r.b, r.a];
    const from = positions.get(a)!;
    const to = positions.get(b)!;
    const adjacent =
      levels.get(a) === levels.get(b) && to.x - from.x <= width + 57;
    const rail = minX - 55 - marriageRail * 24;
    const crossGeneration = levels.get(a) !== levels.get(b);
    const exitA = from.x + width + marriagePort(a, r.id).distance;
    const exitB = to.x - marriagePort(b, r.id).distance;
    if (crossGeneration) marriageRail++;
    const rows: Lane[] = adjacent
      ? []
      : crossGeneration
        ? [
            { level: levels.get(a)!, left: rail, right: exitA, lane: 0 },
            { level: levels.get(b)!, left: rail, right: exitB, lane: 0 },
          ]
        : [{ level: levels.get(a)!, left: exitA, right: exitB, lane: 0 }];
    return { id: r.id, a, b, adjacent, crossGeneration, rail, rows };
  });
  const marriageCounts = assignLanes(marriagePlans.flatMap((p) => p.rows));
  const zone = (level: number) =>
    marriageCounts.has(level) ? 22 + marriageCounts.get(level)! * 18 : 0;
  const rowY = new Map<number, number>([[0, 34 + zone(0)]]);
  const maxLevel = Math.max(...levels.values());
  for (let level = 0; level < maxLevel; level++) {
    const gap = Math.max(
      150,
      70 +
        ((sourceCounts.get(level) ?? 0) + (targetCounts.get(level) ?? 0)) * 16 +
        zone(level + 1),
    );
    rowY.set(level + 1, rowY.get(level)! + height + gap);
  }
  if (preservePositions) {
    for (const [id, position] of positions)
      rowY.set(levels.get(id)!, position.y);
  } else {
    for (const [id, position] of positions)
      position.y = rowY.get(levels.get(id)!)!;
  }
  // Fit the connection lanes into the existing gaps instead of moving whole rows.
  const fixedSpacing = (level: number) => {
    const gap =
      (rowY.get(level + 1) ?? rowY.get(level)! + height + 150) -
      rowY.get(level)! -
      height;
    const tracks =
      (sourceCounts.get(level) ?? 0) +
      (targetCounts.get(level) ?? 0) +
      (marriageCounts.get(level + 1) ?? 0);
    return Math.min(16, Math.max(0.1, (gap - 48) / (tracks + 1)));
  };
  for (const plan of plans) {
    const { route, spine } = plan;
    const ys: number[] = [];
    for (const source of plan.sources) {
      const y =
        rowY.get(source.level)! +
        height +
        24 +
        source.lane * (preservePositions ? fixedSpacing(source.level) : 16);
      ys.push(y);
      for (const id of source.people)
        route.paths.push([
          pt(sourceX(id, route.id), positions.get(id)!.y + height),
          pt(sourceX(id, route.id), y),
        ]);
      if (source.left !== source.right)
        route.paths.push([pt(source.left, y), pt(source.right, y)]);
      route.dots.push(pt(spine, y));
    }
    for (const target of plan.targets) {
      const y = preservePositions
        ? rowY.get(target.level + 1)! -
          24 -
          ((marriageCounts.get(target.level + 1) ?? 0) + target.lane) *
            fixedSpacing(target.level)
        : rowY.get(target.level + 1)! -
          zone(target.level + 1) -
          24 -
          target.lane * 16;
      ys.push(y);
      if (target.left !== target.right)
        route.paths.push([pt(target.left, y), pt(target.right, y)]);
      for (const id of target.people) {
        route.paths.push([
          pt(centerX(id), y),
          pt(centerX(id), positions.get(id)!.y),
        ]);
        if (centerX(id) > target.left && centerX(id) < target.right)
          route.dots.push(pt(centerX(id), y));
      }
      route.dots.push(pt(spine, y));
    }
    route.paths.push([pt(spine, Math.min(...ys)), pt(spine, Math.max(...ys))]);
    route.labelPosition = pt(spine + 13, Math.min(...ys) - 9);
  }
  const marriages: MarriageRoute[] = marriagePlans.map((plan) => {
    const a = positions.get(plan.a)!;
    const b = positions.get(plan.b)!;
    const portA = marriagePort(plan.a, plan.id);
    const portB = marriagePort(plan.b, plan.id);
    const from = pt(a.x + width, a.y + height / 2 + portA.offset);
    const to = pt(b.x, b.y + height / 2 + portB.offset);
    if (plan.adjacent)
      return {
        id: plan.id,
        points: [from, to],
        labelPosition: pt((from.x + to.x) / 2, (from.y + to.y) / 2),
      };
    const spacingA =
      preservePositions && levels.get(plan.a)! > 0
        ? fixedSpacing(levels.get(plan.a)! - 1)
        : 18;
    const spacingB =
      preservePositions && levels.get(plan.b)! > 0
        ? fixedSpacing(levels.get(plan.b)! - 1)
        : 18;
    const y1 = a.y - 22 - plan.rows[0].lane * spacingA;
    const y2 = plan.crossGeneration
      ? b.y - 22 - plan.rows[1].lane * spacingB
      : y1;
    const points = [
      from,
      pt(from.x + portA.distance, from.y),
      pt(from.x + portA.distance, y1),
      ...(plan.crossGeneration ? [pt(plan.rail, y1), pt(plan.rail, y2)] : []),
      pt(to.x - portB.distance, y2),
      pt(to.x - portB.distance, to.y),
      to,
    ];
    return {
      id: plan.id,
      points,
      labelPosition: plan.crossGeneration
        ? pt(plan.rail, (y1 + y2) / 2)
        : pt((from.x + to.x) / 2, y1),
    };
  });
  return { families: plans.map((p) => p.route), marriages };
}

export function routePath(paths: Point[][]): string {
  return paths
    .filter((points) => points.length > 1)
    .map((points) =>
      points.map((p, index) => `${index ? "L" : "M"} ${p.x} ${p.y}`).join(" "),
    )
    .join(" ");
}
