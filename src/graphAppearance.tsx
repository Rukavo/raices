import type { ViewMode } from "./model";
import type { FamilyRoute, Point } from "./routing";

const palettes = {
  modern: [
    "#387f72",
    "#5576ab",
    "#9a6eaa",
    "#b68146",
    "#548c58",
    "#b36f79",
    "#587c91",
    "#938844",
  ],
  constellation: [
    "#76e3d4",
    "#91bdff",
    "#c5a6ff",
    "#ffab91",
    "#a4db9e",
    "#ffa6ce",
    "#8bddff",
    "#ffd884",
  ],
  classic: ["#476549"],
  parchment: ["#744327"],
  minimal: ["#667085"],
};

export function familyColor(mode: ViewMode, index: number) {
  const palette = palettes[mode];
  return palette[index % palette.length];
}

export function CardOrnament({ mode }: { mode?: ViewMode }) {
  if (mode === "parchment")
    return <span aria-hidden="true" className="parchment-sheet" />;
  if (mode === "classic")
    return <span aria-hidden="true" className="scroll-frame" />;
  if (mode !== "constellation") return null;
  return (
    <svg className="orbit" aria-hidden="true" viewBox="0 0 68 68" fill="none">
      <circle cx="34" cy="34" r="27" stroke="currentColor" opacity=".6" />
      <path
        d="M5 41A30 30 0 0 1 43 5M64 31A30 30 0 0 1 36 64"
        stroke="currentColor"
        strokeDasharray="1 3.2"
        strokeLinecap="round"
      />
      <circle cx="12" cy="49.65" r="2.65" fill="currentColor" />
      <path
        d="M52 5Q53 13 61 14Q53 15 52 23Q51 15 43 14Q51 13 52 5Z"
        fill="currentColor"
        stroke="var(--sky-card)"
        strokeWidth="1.5"
      />
      <path d="M59 5v6m-3-3h6" stroke="currentColor" />
    </svg>
  );
}

function splitAtJunctions(paths: Point[][]): Point[][] {
  const xs = new Map<number, Set<number>>(),
    ys = new Map<number, Set<number>>();
  for (const p of paths.flat()) {
    if (!xs.has(p.x)) xs.set(p.x, new Set());
    if (!ys.has(p.y)) ys.set(p.y, new Set());
    xs.get(p.x)!.add(p.y);
    ys.get(p.y)!.add(p.x);
  }
  return paths.flatMap((points) => {
    if (points.length !== 2) return [];
    const [a, b] = points,
      vertical = a.x === b.x,
      horizontal = a.y === b.y;
    if (!vertical && !horizontal) return [points.slice()];
    const start = vertical ? a.y : a.x,
      end = vertical ? b.y : b.x;
    const values = [...(vertical ? xs.get(a.x)! : ys.get(a.y)!)]
      .filter(
        (value) =>
          value >= Math.min(start, end) && value <= Math.max(start, end),
      )
      .sort((x, y) => (end >= start ? 1 : -1) * (x - y));
    return values.slice(1).map((value, index) =>
      vertical
        ? [
            { x: a.x, y: values[index] },
            { x: a.x, y: value },
          ]
        : [
            { x: values[index], y: a.y },
            { x: value, y: a.y },
          ],
    );
  });
}
function bow(a: Point, b: Point) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    length = Math.hypot(dx, dy),
    amount = length > 60 ? Math.min(6, length * 0.045) : 0;
  return {
    dx,
    dy,
    nx: length ? -dy / length : 0,
    ny: length ? dx / length : 0,
    amount,
  };
}
export function organicPath(paths: Point[][]): string {
  return paths
    .filter((p) => p.length > 1)
    .map((points) => {
      let path = `M ${points[0].x} ${points[0].y}`;
      if (points.length === 2) {
        const [a, b] = points,
          curve = bow(a, b);
        return `${path} Q ${(a.x + b.x) / 2 + curve.nx * curve.amount} ${(a.y + b.y) / 2 + curve.ny * curve.amount} ${b.x} ${b.y}`;
      }
      for (let i = 1; i < points.length - 1; i++) {
        const a = points[i - 1],
          b = points[i],
          c = points[i + 1];
        const before = Math.hypot(b.x - a.x, b.y - a.y),
          after = Math.hypot(c.x - b.x, c.y - b.y);
        if (!before || !after) continue;
        const radius = Math.min(12, before / 2, after / 2);
        path += ` L ${b.x - ((b.x - a.x) * radius) / before} ${b.y - ((b.y - a.y) * radius) / before} Q ${b.x} ${b.y} ${b.x + ((c.x - b.x) * radius) / after} ${b.y + ((c.y - b.y) * radius) / after}`;
      }
      const end = points.at(-1)!;
      return path + ` L ${end.x} ${end.y}`;
    })
    .join(" ");
}

// Round only the elbows. At an actual fork all segments must still reach
// the same point, including while a parent or child is being dragged.
export function classicBranch(route: FamilyRoute) {
  const segments = splitAtJunctions(route.paths);
  const at = (p: Point) => `${p.x},${p.y}`;
  const fixed = new Set(route.dots.map(at));
  const ends = new Map<string, { segment: Point[]; end: number }[]>();
  for (const segment of segments) {
    for (const end of [0, 1]) {
      const key = at(segment[end]);
      if (fixed.has(key)) continue;
      if (!ends.has(key)) ends.set(key, []);
      ends.get(key)!.push({ segment, end });
    }
  }
  const arcs: string[] = [];
  for (const pair of ends.values()) {
    if (pair.length !== 2) continue;
    const corner = pair[0].segment[pair[0].end];
    const [a, b] = pair.map(({ segment, end }) => segment[1 - end]);
    if (a.x === b.x || a.y === b.y) continue;
    const [start, finish] = pair.map(({ segment, end }) => {
      const other = segment[1 - end];
      const dx = other.x - corner.x,
        dy = other.y - corner.y;
      const t = Math.min(0.5, 12 / Math.hypot(dx, dy));
      segment[end] = { x: corner.x + dx * t, y: corner.y + dy * t };
      return segment[end];
    });
    arcs.push(`M${at(start)} Q${at(corner)} ${at(finish)}`);
  }
  const sprigs: { x: number; y: number; angle: number }[] = [];
  for (const [a, b] of segments) {
    if (Math.hypot(b.x - a.x, b.y - a.y) < 78) continue;
    const curve = bow(a, b);
    const x = (a.x + b.x + curve.nx * curve.amount) / 2;
    const y = (a.y + b.y + curve.ny * curve.amount) / 2;
    if (Math.hypot(x - route.labelPosition.x, y - route.labelPosition.y) < 28)
      continue;
    sprigs.push({
      x,
      y,
      angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI,
    });
    if (sprigs.length >= 6) break;
  }
  return { path: [organicPath(segments), ...arcs].join(" "), sprigs };
}

export function BranchLeaves({
  sprigs,
}: Pick<ReturnType<typeof classicBranch>, "sprigs">) {
  return (
    <g className="branch-leaves" aria-hidden="true">
      {sprigs.map(({ x, y, angle }, index) => (
        <g
          key={index}
          transform={`translate(${x},${y}) rotate(${angle}) scale(${index % 2 ? -1 : 1},1)`}
        >
          <path d="M-5 0Q-1-12 13-12Q10-2-5 0" fill="#578063" />
          <path d="M-1 0Q6 10 16 6Q10-2-1 0" fill="#879355" />
          <path
            d="M-4 0Q3-6 10-10M0 0L13 5"
            stroke="#e1dfac"
            strokeWidth=".8"
            fill="none"
          />
        </g>
      ))}
    </g>
  );
}
