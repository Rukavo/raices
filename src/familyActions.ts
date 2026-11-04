import { t } from "./i18n";
import {
  fullName,
  uid,
  validateTree,
  type FamilyTree,
  type Person,
} from "./model";
import { placeNewRelative } from "./arrangement";

export type NewRelation =
  "none" | "child" | "sibling" | "parent" | "married" | "partner";

export function addRelatedPerson(
  tree: FamilyTree,
  person: Person,
  relation: NewRelation,
  referenceId: string,
): FamilyTree {
  const reference = tree.people.find((p) => p.id === referenceId);
  if (relation !== "none" && !reference)
    throw new Error(t("Selecciona una persona de referencia."));
  if (relation === "sibling" && !reference!.parents.length)
    throw new Error(
      t(
        "{0} todavía no tiene progenitores registrados. Añádelos a su ficha para poder crear un hermano o una hermana.",
        [fullName(reference!)],
      ),
    );
  if (relation === "parent" && reference!.parents.length === 2)
    throw new Error(
      t(
        "Esta persona ya tiene dos progenitores. Puedes modificarlos en su ficha.",
      ),
    );
  const added = {
    ...person,
    parents:
      relation === "sibling"
        ? [...reference!.parents]
        : relation === "child"
          ? [referenceId]
          : [...person.parents],
  };
  const people = [
    ...tree.people.map((p) =>
      relation === "parent" && p.id === referenceId
        ? { ...p, parents: [...p.parents, added.id] }
        : p,
    ),
    added,
  ];
  const partnerships =
    relation === "married" || relation === "partner"
      ? [
          ...tree.partnerships,
          {
            id: uid(),
            a: referenceId,
            b: added.id,
            status: relation,
            date: {},
            notes: "",
          },
        ]
      : tree.partnerships;
  const result = { ...tree, people, partnerships };
  validateTree(result);
  return placeNewRelative(tree, result, person.id, relation, referenceId);
}
