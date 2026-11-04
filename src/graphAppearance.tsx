import { useId } from "react";
import type { FamilyRoute, Point } from "./routing";

export function ScrollFrame() {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <svg className="scroll-frame" viewBox="0 0 208 104" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-paper`} x2="0" y2="1">
          <stop stopColor="#f8eccc" />
          <stop offset=".45" stopColor="#f4e3b6" />
          <stop offset="1" stopColor="#e6cd94" />
        </linearGradient>
        <linearGradient id={`${id}-roll`}>
          <stop stopColor="#a77a3f" />
          <stop offset=".32" stopColor="#ead29a" />
          <stop offset=".64" stopColor="#fff0c8" />
          <stop offset="1" stopColor="#b78d4d" />
        </linearGradient>
        <pattern
          id={`${id}-fiber`}
          width="31"
          height="17"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M3 4h8m8 6h7M1 15h5"
            stroke="#99713c"
            strokeWidth=".4"
            opacity=".15"
          />
        </pattern>
      </defs>
      <path
        d="M14 13Q104 7 194 13L194 92Q104 98 14 92Z"
        fill={`url(#${id}-paper)`}
        stroke="#b78e51"
        strokeWidth=".8"
      />
      <path
        d="M14 13Q104 7 194 13L194 92Q104 98 14 92Z"
        fill={`url(#${id}-fiber)`}
      />
      <path
        d="M7 9Q14 3 22 9V96Q14 101 7 95Z"
        fill={`url(#${id}-roll)`}
        stroke="#a77e43"
        strokeWidth=".7"
      />
      <path
        d="M186 9Q194 3 201 9V95Q194 101 186 96Z"
        fill={`url(#${id}-roll)`}
        stroke="#a77e43"
        strokeWidth=".7"
      />
      <ellipse
        cx="14.5"
        cy="9"
        rx="7.4"
        ry="3.4"
        fill="#d9bc7c"
        stroke="#a77e43"
        strokeWidth=".7"
      />
      <ellipse
        cx="193.5"
        cy="9"
        rx="7.4"
        ry="3.4"
        fill="#d9bc7c"
        stroke="#a77e43"
        strokeWidth=".7"
      />
      <path
        d="M11 9q5-3 7 0m172 0q5-3 7 0M22 96q-8 4-15-1m179 1q8 4 15-1"
        fill="none"
        stroke="#9c7137"
        strokeWidth=".7"
      />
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
    if (points.length !== 2) return [points];
    const [a, b] = points,
      vertical = a.x === b.x,
      horizontal = a.y === b.y;
    if (!vertical && !horizontal) return [points];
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
  return splitAtJunctions(paths)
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

export function BranchLeaves({ route }: { route: FamilyRoute }) {
  const leaves: { x: number; y: number; angle: number }[] = [];
  for (const points of splitAtJunctions(route.paths))
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i];
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      if (length < 68) continue;
      const count = Math.min(3, Math.floor(length / 100) + 1);
      for (let n = 0; n < count; n++) {
        const t = (n + 1) / (count + 1);
        const curve = bow(a, b);
        const x =
            a.x + (b.x - a.x) * t + 2 * (1 - t) * t * curve.nx * curve.amount,
          y = a.y + (b.y - a.y) * t + 2 * (1 - t) * t * curve.ny * curve.amount;
        if (
          Math.hypot(x - route.labelPosition.x, y - route.labelPosition.y) <
            32 ||
          leaves.length >= 10
        )
          continue;
        leaves.push({
          x,
          y,
          angle:
            (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI +
            (n % 2 ? 32 : -32),
        });
      }
    }
  return (
    <g className="branch-leaves" aria-hidden="true">
      {leaves.map((leaf, index) => (
        <g
          key={index}
          transform={`translate(${leaf.x},${leaf.y}) rotate(${leaf.angle})`}
        >
          <path
            d="M0 0Q5-13 17-10Q17 1 0 0Z"
            fill={
              index % 3 === 0
                ? "#839454"
                : index % 3 === 1
                  ? "#617d47"
                  : "#52765b"
            }
            stroke="#52623a"
            strokeWidth=".6"
          />
          <path d="M0 0 14-9" stroke="#d4dca8" strokeWidth=".6" fill="none" />
        </g>
      ))}
    </g>
  );
}
