import type { Person } from "./model";
import type { Point } from "./routing";

/** Project the user's horizontal preferences onto non-overlapping generation
 * rows. Weighted isotonic regression keeps dragged cards close to the drop and
 * moves automatic neighbours only as far as needed. The generation never changes. */
export function applyPositionPreferences(
  people: Person[],
  positions: Map<string, Point>,
  levels: Map<string, number>,
  width: number,
  gap = 56,
): void {
  const rows = new Map<number, Person[]>();
  for (const person of people) {
    const level = levels.get(person.id)!;
    const row = rows.get(level) ?? [];
    row.push(person);
    rows.set(level, row);
  }
  for (const row of rows.values()) {
    if (!row.some((p) => p.layoutOffset !== undefined)) continue;
    const desired = (p: Person) =>
      positions.get(p.id)!.x + (p.layoutOffset ?? 0);
    const sorted = [...row].sort(
      (a, b) =>
        desired(a) - desired(b) ||
        positions.get(a.id)!.x - positions.get(b.id)!.x ||
        a.id.localeCompare(b.id),
    );
    const step = width + gap;
    const blocks: {
      start: number;
      end: number;
      weight: number;
      total: number;
    }[] = [];
    sorted.forEach((person, index) => {
      const weight = person.layoutOffset === undefined ? 1 : 20;
      blocks.push({
        start: index,
        end: index,
        weight,
        total: (desired(person) - index * step) * weight,
      });
      while (blocks.length > 1) {
        const right = blocks[blocks.length - 1],
          left = blocks[blocks.length - 2];
        if (left.total / left.weight <= right.total / right.weight) break;
        blocks.splice(-2, 2, {
          start: left.start,
          end: right.end,
          weight: left.weight + right.weight,
          total: left.total + right.total,
        });
      }
    });
    for (const block of blocks)
      for (let index = block.start; index <= block.end; index++)
        positions.get(sorted[index].id)!.x =
          block.total / block.weight + index * step;
  }
}
