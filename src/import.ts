import { t } from "./i18n";
import {
  emptyPerson,
  emptyTree,
  normalize,
  uid,
  validateTree,
  type FamilyDate,
  type FamilyTree,
  type Person,
  type Partnership,
} from "./model";

export const columns = [
  "ID",
  "Gen",
  "Name",
  "Last Name 1",
  "Last Name 2",
  "Nickname",
  "Gender",
  "Day of Birth",
  "Month of Birth",
  "Year of Birth",
  "Place of Birth",
  "Country of Birth",
  "ID Partner",
  "ID Parent 1",
  "ID Parent 2",
  "Profession",
  "Day of Death",
  "Month of Death",
  "Year of Death",
  "Studies 1",
  "Studies 2",
  "Stories",
  "Partner Status",
];
const aliases: Record<string, string[]> = {
  ID: ["identificador"],
  Gen: ["generacion"],
  Name: ["nombre"],
  "Last Name 1": ["apellido 1", "primer apellido"],
  "Last Name 2": ["apellido 2", "segundo apellido"],
  Nickname: ["apodo"],
  Gender: ["genero", "sexo"],
  "Day of Birth": ["dia de nacimiento"],
  "Month of Birth": ["mes de nacimiento"],
  "Year of Birth": ["ano de nacimiento"],
  "Place of Birth": ["lugar de nacimiento"],
  "Country of Birth": ["pais de nacimiento"],
  "ID Partner": ["id pareja"],
  "ID Parent 1": ["id progenitor 1", "id padre"],
  "ID Parent 2": ["id progenitor 2", "id madre"],
  Profession: ["profesion"],
  "Day of Death": ["dia de defuncion"],
  "Month of Death": ["mes de defuncion"],
  "Year of Death": ["ano de defuncion"],
  "Studies 1": ["estudios 1"],
  "Studies 2": ["estudios 2"],
  Stories: ["historias", "notas"],
  "Partner Status": ["estado de pareja"],
};
const lookup = new Map(
  columns.flatMap((c) =>
    [c, ...(aliases[c] ?? [])].map((alias) => [normalize(alias), c]),
  ),
);
export type ImportResult = {
  tree: FamilyTree;
  warnings: string[];
  sourceCount: number;
  placeholderCount: number;
};
export function importRows(rows: unknown[][], title: string): ImportResult {
  const headerIndex = rows.findIndex(
    (row) =>
      row.some((c) => lookup.get(normalize(String(c ?? ""))) === "ID") &&
      row.some((c) => lookup.get(normalize(String(c ?? ""))) === "Name"),
  );
  if (headerIndex < 0)
    throw new Error(
      t(
        "No se encuentran las columnas ID y Name (o Nombre). Descarga la plantilla para ver el formato.",
      ),
    );
  const rawHeaders = rows[headerIndex].map((c) => String(c ?? "").trim());
  const headers = rawHeaders.map((c) => lookup.get(normalize(c)) ?? c);
  const knownHeaders = headers.filter((c) => columns.includes(c));
  if (new Set(knownHeaders).size !== knownHeaders.length)
    throw new Error(t("Hay columnas repetidas en la cabecera."));
  const tree = emptyTree(title);
  const warnings: string[] = [];
  const partnerLinks: {
    person: string;
    partner: string;
    status: Partnership["status"];
  }[] = [];
  for (let i = headerIndex + 1; i < rows.length; i++) {
    const values = rows[i];
    if (
      !values.some(
        (c) => c !== null && c !== undefined && String(c).trim() !== "",
      )
    )
      continue;
    const record = Object.fromEntries(
      headers.map((h, col) => [h, String(values[col] ?? "").trim()]),
    );
    const id = record.ID || uid();
    const p = emptyPerson(id);
    if (!record.ID)
      warnings.push(
        t("Fila {0}: se ha generado un ID porque estaba vacío.", [i + 1]),
      );
    p.name = record.Name || "";
    p.lastName1 = record["Last Name 1"] || "";
    p.lastName2 = record["Last Name 2"] || "";
    p.nickname = record.Nickname || "";
    p.gender = record.Gender || "";
    p.birthPlace = record["Place of Birth"] || "";
    p.birthCountry = record["Country of Birth"] || "";
    p.profession = record.Profession || "";
    p.studies1 = record["Studies 1"] || "";
    p.studies2 = record["Studies 2"] || "";
    p.stories = record.Stories || "";
    p.parents = [record["ID Parent 1"], record["ID Parent 2"]].filter(Boolean);
    if (
      record.Gen !== "" &&
      record.Gen !== undefined &&
      Number.isInteger(Number(record.Gen))
    )
      p.generationHint = Number(record.Gen);
    const getDate = (kind: "Birth" | "Death"): FamilyDate => {
      const date: FamilyDate = {};
      for (const [part, field] of [
        ["Day", "day"],
        ["Month", "month"],
        ["Year", "year"],
      ] as const) {
        const key = `${part} of ${kind}`;
        const text = record[key];
        if (text) {
          const number = Number(text);
          if (Number.isInteger(number) && number > 0) date[field] = number;
          else {
            p.extras[key] = text;
            warnings.push(
              t("Fila {0}: «{1}» se conserva como dato adicional ({2}).", [
                i + 1,
                key,
                text,
              ]),
            );
          }
        }
      }
      return date;
    };
    p.birth = getDate("Birth");
    p.death = getDate("Death");
    for (const [key, value] of Object.entries(record))
      if (key && !columns.includes(key) && value) p.extras[key] = value;
    const status = normalize(record["Partner Status"] || "partner");
    const mappedStatus: Partnership["status"] = [
      "married",
      "matrimonio",
      "casados",
    ].includes(status)
      ? "married"
      : ["divorced", "separacion", "divorciados"].includes(status)
        ? "divorced"
        : "partner";
    for (const partner of (record["ID Partner"] || "")
      .split(/[|;]/)
      .map((v) => v.trim())
      .filter(Boolean)) {
      if (partner === id) {
        p.extras["ID Partner (original)"] = partner;
        warnings.push(
          t(
            "Fila {0}: {1} figura como su propia pareja. No se crea ese enlace; el dato original se conserva en su ficha.",
            [i + 1, id],
          ),
        );
      } else partnerLinks.push({ person: id, partner, status: mappedStatus });
    }
    if (!p.name) p.placeholder = true;
    tree.people.push(p);
  }
  if (!tree.people.length)
    throw new Error(t("El archivo no contiene personas."));
  const sourceCount = tree.people.length;
  const ids = new Set(tree.people.map((p) => p.id));
  if (ids.size !== tree.people.length)
    throw new Error(
      t("Hay IDs repetidos. Cada persona debe tener un identificador único."),
    );
  const referenced = new Set([
    ...tree.people.flatMap((p) => p.parents),
    ...partnerLinks.map((link) => link.partner),
  ]);
  for (const id of referenced) {
    if (ids.has(id)) continue;
    tree.people.push({ ...emptyPerson(id), placeholder: true });
    ids.add(id);
    warnings.push(
      t(
        "La persona {0} está mencionada, pero no tiene ficha. Se ha creado una ficha pendiente.",
        [id],
      ),
    );
  }
  const pairs = new Map<string, Partnership>();
  for (const link of partnerLinks) {
    const key = [link.person, link.partner].sort().join("\0");
    if (!pairs.has(key))
      pairs.set(key, {
        id: uid(),
        a: link.person,
        b: link.partner,
        status: link.status,
        date: {},
        notes: "",
      });
    else if (pairs.get(key)!.status !== link.status)
      warnings.push(
        t(
          "La pareja {0} / {1} tiene estados distintos. Se conserva el primero.",
          [link.person, link.partner],
        ),
      );
  }
  tree.partnerships = [...pairs.values()];
  validateTree(tree);
  return {
    tree,
    warnings,
    sourceCount,
    placeholderCount: tree.people.length - sourceCount,
  };
}
export async function readSpreadsheet(file: File): Promise<ImportResult> {
  if (file.size > 25 * 1024 * 1024)
    throw new Error(
      t("El archivo supera el límite de 25 MB para hojas de cálculo."),
    );
  const XLSX = await import("xlsx");
  const buffer = await file.arrayBuffer();
  let workbook;
  if (/\.csv$/i.test(file.name)) {
    let text = new TextDecoder("utf-8").decode(buffer);
    if (text.includes("\uFFFD"))
      text = new TextDecoder("windows-1252").decode(buffer);
    workbook = XLSX.read(text.replace(/^\uFEFF/, ""), {
      type: "string",
      raw: true,
    });
  } else workbook = XLSX.read(buffer, { type: "array", cellDates: false });
  for (const sheet of workbook.SheetNames) {
    const rows = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[sheet], {
      header: 1,
      defval: null,
      blankrows: false,
      raw: true,
    });
    if (
      !rows.some(
        (row) =>
          row.some((c) => lookup.get(normalize(String(c ?? ""))) === "ID") &&
          row.some((c) => lookup.get(normalize(String(c ?? ""))) === "Name"),
      )
    )
      continue;
    return importRows(
      rows,
      file.name.replace(/\.[^.]+$/, "").replace(/[_-]/g, " "),
    );
  }
  throw new Error(
    t(
      "Ninguna hoja contiene las columnas ID y Name. Utiliza la plantilla de importación.",
    ),
  );
}
export function mergeTrees(
  current: FamilyTree,
  incoming: FamilyTree,
): FamilyTree {
  // Existing people always win. Never silently overwrite a person's information.
  const overlaps = incoming.people.filter((p) =>
    current.people.some((existing) => existing.id === p.id),
  );
  if (overlaps.length)
    throw new Error(
      t(
        "No se pueden combinar: {0} identificadores ya existen. Usa «Sustituir árbol» o cambia esos IDs en el archivo.",
        [overlaps.length],
      ),
    );
  const result = {
    ...current,
    isDemo: false,
    people: [...current.people, ...incoming.people],
    partnerships: [...current.partnerships, ...incoming.partnerships],
    updatedAt: new Date().toISOString(),
  };
  validateTree(result);
  return result;
}
