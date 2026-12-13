import type { FamilyRoute, Point, MarriageRoute } from "./routing";
import type { TreeOrientation } from "./model";
import { layoutPoint } from "./layoutAxes";

/** During the gesture only the affected endpoints move; all automatic routing
 * is recomputed after release. This keeps the pointer responsive on large trees. */
export function previewFamily(
  route: FamilyRoute,
  id: string,
  before: Point,
  dx: number,
  width: number,
  height: number,
): FamilyRoute {
  return previewFamilyGroup(route, new Map([[id, before]]), dx, width, height);
}
export function previewFamilyGroup(
  route: FamilyRoute,
  originals: Map<string, Point>,
  dx: number,
  width: number,
  height: number,
  orientation: TreeOrientation = "vertical",
): FamilyRoute {
  if (orientation === "horizontal") {
    const swap = (p: Point) => layoutPoint(p, orientation);
    const preview = previewFamilyGroup(
      { ...route, paths: route.paths.map((path) => path.map(swap)) },
      new Map([...originals].map(([id, p]) => [id, swap(p)])),
      dx,
      height,
      width,
    );
    return { ...route, paths: preview.paths.map((path) => path.map(swap)) };
  }
  if (
    ![...originals.keys()].some(
      (id) => route.parents.includes(id) || route.children.includes(id),
    )
  )
    return route;
  const extensions: Point[][] = [];
  const paths = route.paths.map((points) => {
    if (points.length !== 2 || points[0].x !== points[1].x) return points;
    const source = [...originals].some(
      ([id, before]) =>
        route.parents.includes(id) &&
        Math.abs(points[0].y - before.y - height) < 0.001 &&
        points[0].x >= before.x &&
        points[0].x <= before.x + width,
    );
    const target = [...originals].some(
      ([id, before]) =>
        route.children.includes(id) &&
        Math.abs(points[1].y - before.y) < 0.001 &&
        Math.abs(points[1].x - before.x - width / 2) < 0.001,
    );
    if (!source && !target) return points;
    const bus = points[source ? 1 : 0];
    extensions.push([{ ...bus }, { x: bus.x + dx, y: bus.y }]);
    return points.map((p) => ({ x: p.x + dx, y: p.y }));
  });
  return { ...route, paths: [...paths, ...extensions] };
}
export function previewMarriage(
  route: MarriageRoute,
  source: boolean,
  dx: number,
  orientation: TreeOrientation = "vertical",
): MarriageRoute {
  if (orientation === "horizontal") {
    const swap = (p: Point) => layoutPoint(p, orientation);
    const preview = previewMarriage(
      {
        ...route,
        points: route.points.map(swap),
        labelPosition: swap(route.labelPosition),
      },
      source,
      dx,
    );
    return {
      ...route,
      points: preview.points.map(swap),
      labelPosition: swap(preview.labelPosition),
    };
  }
  const points = route.points.map((p) => ({ ...p }));
  if (points.length === 2) points[source ? 0 : 1].x += dx;
  else if (source) for (let i = 0; i < 3; i++) points[i].x += dx;
  else
    for (let i = points.length - 3; i < points.length; i++) points[i].x += dx;
  return {
    ...route,
    points,
    labelPosition:
      points.length <= 6
        ? { ...route.labelPosition, x: route.labelPosition.x + dx / 2 }
        : route.labelPosition,
  };
}
