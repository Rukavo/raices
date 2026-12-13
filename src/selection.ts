import { t } from "./i18n";
import { emptyTree, validateTree, type FamilyTree } from "./model";
import { rememberPositions } from "./arrangement";
import { layoutSize } from "./layout";
import { layoutPoint, orientations, positionField } from "./layoutAxes";
import { mergeTrees } from "./import";

export function treeFromSelection(
  source: FamilyTree,
  ids: Set<string>,
  title = t("Selección de {0}", [source.title]),
): FamilyTree {
  if (!title.trim())
    throw new Error(t("Escribe un nombre para el nuevo árbol."));
  const positioned = orientations.reduce(
    (tree, orientation) => rememberPositions({ ...tree, orientation }),
    source,
  );
  const people = structuredClone(
    positioned.people.filter((p) => ids.has(p.id)),
  );
  if (!people.length) throw new Error(t("Selecciona al menos una persona."));
  const included = new Set(people.map((p) => p.id));
  const result: FamilyTree = {
    ...emptyTree(title.trim().slice(0, 120)),
    description: source.description,
    viewMode: source.viewMode,
    orientation: source.orientation,
    people: people.map((p) => ({
      ...p,
      parents: p.parents.filter((id) => included.has(id)),
    })),
    partnerships: structuredClone(
      source.partnerships.filter((p) => included.has(p.a) && included.has(p.b)),
    ),
  };
  validateTree(result);
  return result;
}

export function addSelectionToTree(
  target: FamilyTree,
  selection: FamilyTree,
): FamilyTree {
  // Check IDs before placing or writing anything; existing records are never overwritten.
  const merged = mergeTrees(target, selection);
  if (!target.people.length) return merged;
  if (!selection.people.length) return merged;
  let positioned = target,
    incoming = selection;
  for (const orientation of orientations) {
    const key = positionField(orientation);
    const { width, height } = layoutSize(orientation);
    const project = (tree: FamilyTree) =>
      tree.people.map((p) => layoutPoint(p[key]!, orientation));
    positioned = rememberPositions({ ...positioned, orientation });
    incoming = rememberPositions({ ...incoming, orientation });
    const existing = project(positioned),
      added = project(incoming);
    const rows = [...new Set(existing.map((p) => p.y))].sort((a, b) => a - b);
    const sourceRows = [...new Set(added.map((p) => p.y))].sort(
      (a, b) => a - b,
    );
    while (rows.length < sourceRows.length)
      rows.push(rows.at(-1)! + height + 150);
    const dx =
      Math.max(...existing.map((p) => p.x + width)) +
      80 -
      Math.min(...added.map((p) => p.x));
    incoming = {
      ...incoming,
      people: incoming.people.map((p, index) => ({
        ...p,
        [key]: layoutPoint(
          {
            x: added[index].x + dx,
            y: rows[sourceRows.indexOf(added[index].y)],
          },
          orientation,
        ),
      })),
    };
  }
  const result = {
    ...merged,
    people: [...positioned.people, ...incoming.people],
  };
  validateTree(result);
  return result;
}
