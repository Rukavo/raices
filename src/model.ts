import { t, getLanguage } from "./i18n";
export type FamilyDate = { day?: number; month?: number; year?: number };
export const viewModes = [
  "modern",
  "classic",
  "parchment",
  "constellation",
  "minimal",
] as const;
export type ViewMode = (typeof viewModes)[number];
export type TreeOrientation = "vertical" | "horizontal";
export type Person = {
  id: string;
  name: string;
  lastName1: string;
  lastName2: string;
  nickname: string;
  gender: string;
  birth: FamilyDate;
  death: FamilyDate;
  birthPlace: string;
  birthCountry: string;
  profession: string;
  studies1: string;
  studies2: string;
  stories: string;
  parents: string[];
  photo?: string;
  generationHint?: number;
  placeholder?: boolean;
  layoutOffset?: number;
  layoutPosition?: { x: number; y: number };
  horizontalLayoutPosition?: { x: number; y: number };
  extras: Record<string, string>;
};
export type Partnership = {
  id: string;
  a: string;
  b: string;
  status: "married" | "partner" | "divorced";
  date: FamilyDate;
  notes: string;
};
export type FamilyTree = {
  schemaVersion: 1;
  id: string;
  title: string;
  description: string;
  people: Person[];
  partnerships: Partnership[];
  createdAt: string;
  updatedAt: string;
  isDemo: boolean;
  viewMode?: ViewMode;
  orientation?: TreeOrientation;
};
export const uid = () => crypto.randomUUID();
export function emptyPerson(id: string = uid()): Person {
  return {
    id,
    name: "",
    lastName1: "",
    lastName2: "",
    nickname: "",
    gender: "",
    birth: {},
    death: {},
    birthPlace: "",
    birthCountry: "",
    profession: "",
    studies1: "",
    studies2: "",
    stories: "",
    parents: [],
    extras: {},
  };
}
export function emptyTree(title = t("Mi árbol familiar")): FamilyTree {
  const now = new Date().toISOString();
  return {
    schemaVersion: 1,
    id: uid(),
    title,
    description: "",
    people: [],
    partnerships: [],
    createdAt: now,
    updatedAt: now,
    isDemo: false,
  };
}
export const fullName = (p: Person) =>
  [p.name, p.lastName1, p.lastName2].filter(Boolean).join(" ") ||
  t("Sin nombre");
export const initials = (p: Person) =>
  ((p.name[0] || "?") + (p.lastName1[0] || "")).toUpperCase();
export const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
export function formatDate(d: FamilyDate): string {
  const month = d.month
    ? new Intl.DateTimeFormat(getLanguage(), { month: "short" })
        .format(new Date(2000, d.month - 1, 1))
        .replace(".", "")
    : "";
  return [d.day, month, d.year]
    .filter((v) => v !== undefined && v !== "")
    .join(" ");
}
export function lifeYears(p: Person): string {
  return [
    p.birth.year ? `${p.birth.year}` : "",
    p.death.year ? `† ${p.death.year}` : Object.keys(p.death).length ? "†" : "",
  ]
    .filter(Boolean)
    .join(" — ");
}
export function dateError(d: FamilyDate): string | null {
  if (!d || typeof d !== "object" || Array.isArray(d))
    return t("La fecha no tiene un formato válido.");
  if (Object.keys(d).some((key) => !["day", "month", "year"].includes(key)))
    return t("La fecha contiene campos no válidos.");
  if (
    d.year !== undefined &&
    (!Number.isInteger(d.year) || d.year < 1 || d.year > 9999)
  )
    return t("El año debe estar entre 1 y 9999.");
  if (
    d.month !== undefined &&
    (!Number.isInteger(d.month) || d.month < 1 || d.month > 12)
  )
    return t("El mes debe estar entre 1 y 12.");
  if (d.day !== undefined) {
    const year = d.year ?? 2000;
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const max = d.month
      ? [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][
          d.month - 1
        ]
      : 31;
    if (!Number.isInteger(d.day) || d.day < 1 || d.day > max)
      return t("El día no existe en ese mes.");
  }
  return null;
}
export function personDateError(p: Person): string | null {
  const err = dateError(p.birth) || dateError(p.death);
  if (err) return err;
  if (p.birth.year && p.death.year) {
    const birth = [p.birth.year, p.birth.month ?? 1, p.birth.day ?? 1];
    const death = [p.death.year, p.death.month ?? 12, p.death.day ?? 31];
    if (
      birth[0] * 10000 + birth[1] * 100 + birth[2] >
      death[0] * 10000 + death[1] * 100 + death[2]
    )
      return t("La defunción no puede ser anterior al nacimiento.");
  }
  return null;
}
export function ancestorsOf(id: string, people: Person[]): Set<string> {
  const byId = new Map(people.map((p) => [p.id, p]));
  const found = new Set<string>();
  const pending = [...(byId.get(id)?.parents ?? [])];
  while (pending.length) {
    const next = pending.pop()!;
    if (!found.has(next)) {
      found.add(next);
      pending.push(...(byId.get(next)?.parents ?? []));
    }
  }
  return found;
}
export function branchOf(id: string, tree: FamilyTree): Set<string> {
  const person = tree.people.find((p) => p.id === id);
  if (!person) return new Set();
  const ids = ancestorsOf(id, tree.people);
  ids.add(id);
  const children = new Map<string, string[]>();
  for (const p of tree.people)
    for (const parent of p.parents) {
      const siblings = children.get(parent) ?? [];
      siblings.push(p.id);
      children.set(parent, siblings);
    }
  const pending = [id];
  for (let i = 0; i < pending.length; i++)
    for (const child of children.get(pending[i]) ?? [])
      if (!ids.has(child)) {
        ids.add(child);
        pending.push(child);
      }
  // A shared known progenitor also identifies half-siblings. They are not
  // descendant roots: exploring this person need not include nieces/nephews.
  for (const parent of person.parents)
    for (const sibling of children.get(parent) ?? []) ids.add(sibling);
  for (const r of tree.partnerships)
    if (ids.has(r.a) || ids.has(r.b)) {
      ids.add(r.a);
      ids.add(r.b);
    }
  return ids;
}
export function validateTree(tree: FamilyTree): void {
  if (!tree || typeof tree !== "object")
    throw new Error(t("El archivo no contiene un árbol válido."));
  if (tree.schemaVersion !== 1)
    throw new Error(t("Esta versión del archivo no es compatible."));
  if (
    typeof tree.title !== "string" ||
    !tree.title.trim() ||
    typeof tree.id !== "string" ||
    !tree.id
  )
    throw new Error(t("Faltan el título o el identificador del árbol."));
  if (
    typeof tree.description !== "string" ||
    typeof tree.isDemo !== "boolean" ||
    typeof tree.createdAt !== "string" ||
    typeof tree.updatedAt !== "string" ||
    !Number.isFinite(Date.parse(tree.createdAt)) ||
    !Number.isFinite(Date.parse(tree.updatedAt))
  )
    throw new Error(t("Los metadatos del árbol no tienen un formato válido."));
  if (!Array.isArray(tree.people) || !Array.isArray(tree.partnerships))
    throw new Error(t("El archivo no contiene un árbol válido."));
  if (tree.viewMode !== undefined && !viewModes.includes(tree.viewMode))
    throw new Error(t("El modo de visualización no es válido."));
  if (
    tree.orientation !== undefined &&
    !["vertical", "horizontal"].includes(tree.orientation)
  )
    throw new Error(t("La orientación del árbol no es válida."));
  if (tree.people.length > 10000)
    throw new Error(
      t("El límite de esta versión es de 10.000 personas por árbol."),
    );
  const ids = new Set<string>();
  const fields = [
    "name",
    "lastName1",
    "lastName2",
    "nickname",
    "gender",
    "birthPlace",
    "birthCountry",
    "profession",
    "studies1",
    "studies2",
    "stories",
  ] as const;
  for (const p of tree.people) {
    if (!p || typeof p.id !== "string" || !p.id || ids.has(p.id))
      throw new Error(t("Identificador vacío o repetido: {0}.", [p?.id ?? ""]));
    ids.add(p.id);
    for (const position of [p.layoutPosition, p.horizontalLayoutPosition]) {
      if (position === undefined) continue;
      if (
        !position ||
        typeof position !== "object" ||
        Array.isArray(position) ||
        [position.x, position.y].some(
          (value) =>
            typeof value !== "number" ||
            !Number.isFinite(value) ||
            Math.abs(value) > 1000000,
        )
      )
        throw new Error(t("La posición de {0} no es válida.", [p.id]));
    }
    if (
      p.layoutOffset !== undefined &&
      (typeof p.layoutOffset !== "number" ||
        !Number.isFinite(p.layoutOffset) ||
        Math.abs(p.layoutOffset) > 1000000)
    )
      throw new Error(
        t("La preferencia de posición de {0} no es válida.", [p.id]),
      );
    if (
      fields.some((k) => typeof p[k] !== "string") ||
      !Array.isArray(p.parents) ||
      p.parents.length > 2 ||
      new Set(p.parents).size !== p.parents.length ||
      !p.birth ||
      !p.death ||
      !p.extras ||
      typeof p.extras !== "object" ||
      Array.isArray(p.extras)
    )
      throw new Error(t("La ficha {0} tiene un formato inválido.", [p.id]));
    if (Object.values(p.extras).some((v) => typeof v !== "string"))
      throw new Error(
        t("Los campos adicionales de {0} no son válidos.", [p.id]),
      );
    if (personDateError(p))
      throw new Error(`${fullName(p)}: ${personDateError(p)}`);
    if (
      p.photo !== undefined &&
      !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(p.photo)
    )
      throw new Error(t("La fotografía de {0} no es válida.", [fullName(p)]));
  }
  const byId = new Map(tree.people.map((p) => [p.id, p]));
  for (const p of tree.people) {
    if (p.parents.some((id) => !ids.has(id) || id === p.id))
      throw new Error(
        t("Los progenitores de {0} no son válidos.", [fullName(p)]),
      );
  }
  // Kahn's algorithm validates ancestry without recursive stack growth.
  const pending = new Map(tree.people.map((p) => [p.id, p.parents.length]));
  const children = new Map<string, string[]>();
  for (const p of tree.people)
    for (const parent of p.parents)
      children.set(parent, [...(children.get(parent) ?? []), p.id]);
  const queue = tree.people.filter((p) => !p.parents.length).map((p) => p.id);
  let visited = 0;
  for (let index = 0; index < queue.length; index++) {
    const id = queue[index];
    visited++;
    for (const child of children.get(id) ?? []) {
      pending.set(child, pending.get(child)! - 1);
      if (pending.get(child) === 0) queue.push(child);
    }
  }
  if (visited !== tree.people.length)
    throw new Error(
      t(
        "El parentesco forma un ciclo: una persona no puede ser su propio antepasado.",
      ),
    );
  const pairIds = new Set<string>();
  const pairKeys = new Set<string>();
  for (const r of tree.partnerships) {
    if (
      !r ||
      typeof r.id !== "string" ||
      !r.id ||
      pairIds.has(r.id) ||
      !byId.has(r.a) ||
      !byId.has(r.b) ||
      r.a === r.b ||
      !["married", "partner", "divorced"].includes(r.status) ||
      typeof r.notes !== "string" ||
      !r.date ||
      dateError(r.date)
    )
      throw new Error(t("Hay una relación de pareja inválida o repetida."));
    const key = [r.a, r.b].sort().join("\0");
    if (pairKeys.has(key))
      throw new Error(t("La misma pareja aparece más de una vez."));
    pairKeys.add(key);
    pairIds.add(r.id);
    if (
      ancestorsOf(r.a, tree.people).has(r.b) ||
      ancestorsOf(r.b, tree.people).has(r.a)
    )
      throw new Error(
        t(
          "Una relación de pareja no puede unir a una persona con su ascendiente directo.",
        ),
      );
  }
}
export const relationLabel = (status: Partnership["status"]) =>
  ({
    married: t("Matrimonio"),
    partner: t("Pareja"),
    divorced: t("Separación"),
  })[status];
