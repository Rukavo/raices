import { t } from "./i18n";
import { emptyTree, validateTree, type FamilyTree } from "./model";
import { rememberPositions } from "./arrangement";
import { CARD_WIDTH, CARD_HEIGHT } from "./layout";
import { mergeTrees } from "./import";

export function treeFromSelection(
  source: FamilyTree,
  ids: Set<string>,
  title = t("Selección de {0}", [source.title]),
): FamilyTree {
  if (!title.trim())
    throw new Error(t("Escribe un nombre para el nuevo árbol."));
  const positioned = rememberPositions(source);
  const people = structuredClone(
    positioned.people.filter((p) => ids.has(p.id)),
  );
  if (!people.length) throw new Error(t("Selecciona al menos una persona."));
  const included = new Set(people.map((p) => p.id));
  const result: FamilyTree = {
    ...emptyTree(title.trim().slice(0, 120)),
    description: source.description,
    viewMode: source.viewMode,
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
  const positioned = rememberPositions(target);
  const incoming = rememberPositions(selection);
  const rows = [
    ...new Set(positioned.people.map((p) => p.layoutPosition!.y)),
  ].sort((a, b) => a - b);
  const sourceRows = [
    ...new Set(incoming.people.map((p) => p.layoutPosition!.y)),
  ].sort((a, b) => a - b);
  while (rows.length < sourceRows.length)
    rows.push(rows.at(-1)! + CARD_HEIGHT + 150);
  const dx =
    Math.max(
      ...positioned.people.map((p) => p.layoutPosition!.x + CARD_WIDTH),
    ) +
    80 -
    Math.min(...incoming.people.map((p) => p.layoutPosition!.x));
  const result: FamilyTree = {
    ...merged,
    people: [
      ...positioned.people,
      ...incoming.people.map((p) => ({
        ...p,
        layoutPosition: {
          x: p.layoutPosition!.x + dx,
          y: rows[sourceRows.indexOf(p.layoutPosition!.y)],
        },
      })),
    ],
  };
  validateTree(result);
  return result;
}
