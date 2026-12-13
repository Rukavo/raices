import dagre from "@dagrejs/dagre";
import type { Edge, Node } from "@xyflow/react";
import { type FamilyTree, type Person, type ViewMode } from "./model";
import { routeFamilies, type FamilyRoute } from "./routing";
import { applyPositionPreferences } from "./placement";
import { layoutPoint, orientationOf, positionField } from "./layoutAxes";

export const CARD_WIDTH = 208;
export const CARD_HEIGHT = 104;
export const layoutSize = (orientation: FamilyTree["orientation"]) =>
  orientation === "horizontal"
    ? { width: CARD_HEIGHT, height: CARD_WIDTH }
    : { width: CARD_WIDTH, height: CARD_HEIGHT };
export type PersonNodeData = {
  person: Person;
  dimmed: boolean;
  viewMode?: ViewMode;
  [key: string]: unknown;
};
export type TreeLayout = {
  nodes: Node[];
  edges: Edge[];
  generations: number;
  levels: Map<string, number>;
  families: FamilyRoute[];
  basePositions: Map<string, { x: number; y: number }>;
};
export function buildLayout(tree: FamilyTree): TreeLayout {
  const orientation = orientationOf(tree);
  const point = (p: { x: number; y: number }) => layoutPoint(p, orientation);
  const { width, height } = layoutSize(orientation);
  const positionKey = positionField(orientation);
  if (!tree.people.length)
    return {
      nodes: [],
      edges: [],
      generations: 0,
      levels: new Map(),
      families: [],
      basePositions: new Map(),
    };
  const ids = tree.people.map((p) => p.id);
  const root = new Map(ids.map((id) => [id, id]));
  const find = (id: string): string => {
    let next = id;
    while (root.get(next) !== next) next = root.get(next)!;
    return next;
  };
  for (const r of tree.partnerships) root.set(find(r.b), find(r.a));
  let groups = new Map<string, Person[]>();
  for (const p of tree.people) {
    const key = find(p.id);
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  function levelsFor(current: Map<string, Person[]>) {
    const personGroup = new Map(
      [...current].flatMap(([key, members]) =>
        members.map((p) => [p.id, key] as const),
      ),
    );
    const parents = new Map(
      [...current.keys()].map((key) => [key, new Set<string>()]),
    );
    const children = new Map(
      [...current.keys()].map((key) => [key, new Set<string>()]),
    );
    for (const p of tree.people)
      for (const parent of p.parents) {
        const a = personGroup.get(parent)!;
        const b = personGroup.get(p.id)!;
        if (a !== b) {
          parents.get(b)!.add(a);
          children.get(a)!.add(b);
        }
      }
    const degrees = new Map(
      [...parents].map(([key, values]) => [key, values.size]),
    );
    const levels = new Map([...current.keys()].map((key) => [key, 0]));
    const queue = [...degrees]
      .filter(([, value]) => value === 0)
      .map(([key]) => key);
    for (let i = 0; i < queue.length; i++) {
      const key = queue[i];
      for (const child of children.get(key)!) {
        levels.set(child, Math.max(levels.get(child)!, levels.get(key)! + 1));
        degrees.set(child, degrees.get(child)! - 1);
        if (degrees.get(child) === 0) queue.push(child);
      }
    }
    return {
      personGroup,
      parents,
      levels,
      cyclic: queue.length !== current.size,
    };
  }
  let grouping = levelsFor(groups);
  // Cross-generation marriages can make spouse components cyclic. In that case,
  // preserve ancestry generations and draw the partnership between its own rows.
  if (grouping.cyclic) {
    groups = new Map(tree.people.map((p) => [p.id, [p]]));
    grouping = levelsFor(groups);
  }
  const graph = new dagre.graphlib.Graph().setGraph({
    rankdir: "TB",
    nodesep: 80,
    ranksep: 100,
    marginx: 40,
    marginy: 40,
  });
  graph.setDefaultEdgeLabel(() => ({}));
  for (const [key, members] of groups)
    graph.setNode(key, {
      width: members.length * width + (members.length - 1) * 56,
      height,
    });
  for (const [child, parents] of grouping.parents)
    for (const parent of parents) graph.setEdge(parent, child);
  dagre.layout(graph);
  // Keep Dagre's actual layers: reusing longest-path levels with its X positions
  // can move otherwise separated spouse groups onto the same row.
  const layerYs = [
    ...new Set([...groups.keys()].map((key) => graph.node(key).y)),
  ].sort((a, b) => a - b);
  const positions = new Map<string, { x: number; y: number }>();
  const levels = new Map<string, number>();
  for (const [key, members] of groups) {
    const group = graph.node(key);
    const left = group.x - group.width / 2;
    members.forEach((person, index) => {
      const level = layerYs.indexOf(group.y);
      const position = {
        x: left + index * (width + 56),
        y: 30 + level * (height + 114),
      };
      positions.set(person.id, position);
      levels.set(person.id, level);
    });
  }
  const basePositions = new Map(
    [...positions].map(([id, position]) => [id, point({ ...position })]),
  );
  if (orientation === "vertical")
    applyPositionPreferences(tree.people, positions, levels, width);
  const routed = routeFamilies(tree, positions, levels, width, height);
  // Absolute positions preserve an existing arrangement across topology changes.
  // Old backups without them continue to use Dagre and layoutOffset.
  if (tree.people.some((p) => p[positionKey])) {
    for (const person of tree.people) {
      const saved = person[positionKey];
      if (saved) positions.set(person.id, point({ ...saved }));
    }
    const rows = [...new Set([...positions.values()].map((p) => p.y))].sort(
      (a, b) => a - b,
    );
    for (const [id, position] of positions)
      levels.set(id, rows.indexOf(position.y));
    const stableRoutes = routeFamilies(
      tree,
      positions,
      levels,
      width,
      height,
      true,
    );
    routed.families = stableRoutes.families;
    routed.marriages = stableRoutes.marriages;
  }
  if (orientation === "horizontal") {
    for (const route of routed.families) {
      route.paths = route.paths.map((path) => path.map(point));
      route.dots = route.dots.map(point);
      route.labelPosition = point(route.labelPosition);
    }
    for (const route of routed.marriages) {
      route.points = route.points.map(point);
      route.labelPosition = point(route.labelPosition);
    }
  }
  const nodes: Node[] = tree.people.map((person) => ({
    id: person.id,
    type: "person",
    position: point(positions.get(person.id)!),
    data: { person, dimmed: false },
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
  }));
  const edges: Edge[] = routed.families.map((family) => ({
    id: `family:${family.id}`,
    source: family.parents[0],
    target: family.children[0],
    sourceHandle: orientation === "horizontal" ? "right" : "bottom",
    targetHandle: orientation === "horizontal" ? "left" : "top",
    type: "family",
    data: { route: family },
  }));
  for (const r of tree.partnerships) {
    const a = positions.get(r.a)!;
    const b = positions.get(r.b)!;
    const [left, right] = a.x <= b.x ? [r.a, r.b] : [r.b, r.a];
    edges.push({
      id: `partner:${r.id}`,
      source: left,
      target: right,
      sourceHandle: orientation === "horizontal" ? "bottom" : "right",
      targetHandle: orientation === "horizontal" ? "top" : "left",
      type: "partnership",
      data: {
        status: r.status,
        route: routed.marriages.find((route) => route.id === r.id),
        people: [r.a, r.b],
      },
    });
  }
  return {
    nodes,
    edges,
    generations: Math.max(...levels.values()) + 1,
    levels,
    families: routed.families,
    basePositions,
  };
}
