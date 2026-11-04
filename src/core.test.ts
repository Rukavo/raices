import { describe, expect, it } from "vitest";
import fs from "node:fs";
import JSZip from "jszip";
import { emptyPerson, emptyTree, personDateError, validateTree } from "./model";
import { demoTree } from "./demo";
import { columns, importRows, mergeTrees, readSpreadsheet } from "./import";
import { createBackup, readBackup } from "./backup";
import { buildLayout, CARD_WIDTH } from "./layout";

describe("Family records", () => {
  it("accepts partial dates and rejects impossible dates and reversed lifespans", () => {
    const p = emptyPerson("one");
    p.birth = { year: 1992 };
    expect(personDateError(p)).toBeNull();
    p.birth = { day: 29, month: 2, year: 1900 };
    expect(personDateError(p)).not.toBeNull();
    p.birth = { day: 29, month: 2, year: 2000 };
    expect(personDateError(p)).toBeNull();
    p.death = { year: 1999 };
    expect(personDateError(p)).not.toBeNull();
  });
  it("rejects ancestry cycles, duplicate IDs and ancestor partnerships", () => {
    const tree = demoTree();
    tree.people[0].parents = ["mateo"];
    expect(() => validateTree(tree)).toThrow(/ciclo/);
    const duplicate = demoTree();
    duplicate.people.push(duplicate.people[0]);
    expect(() => validateTree(duplicate)).toThrow(/repetido/);
    const relationship = demoTree();
    relationship.partnerships.push({
      id: "invalid",
      a: "antonio",
      b: "mateo",
      status: "partner",
      date: {},
      notes: "",
    });
    expect(() => validateTree(relationship)).toThrow(/ascendiente/);
  });
});
describe("Spreadsheet import", () => {
  it("preserves partial dates, zero generation, extra fields and missing references", () => {
    const result = importRows(
      [
        columns.concat("Favorite Food"),
        [
          "A",
          0,
          "Ana",
          "Rivera",
          "",
          "",
          "F",
          "",
          "",
          1965,
          "Madrid",
          "España",
          "B",
          "",
          "",
          "Maestra",
          "",
          "",
          "",
          "",
          "",
          "Una historia",
          "married",
          "Arroz",
        ],
        ["C", -1, "Clara", "", "", "", "", "", "", 1992, "", "", "", "A", "B"],
      ],
      "Familia",
    );
    expect(result.sourceCount).toBe(2);
    expect(result.placeholderCount).toBe(1);
    expect(result.tree.people[0].generationHint).toBe(0);
    expect(result.tree.people[0].birth).toEqual({ year: 1965 });
    expect(result.tree.people[0].extras["Favorite Food"]).toBe("Arroz");
    expect(result.tree.partnerships[0].status).toBe("married");
    expect(result.tree.people[2].id).toBe("B");
    expect(result.tree.people[2].placeholder).toBe(true);
  });
  it("deduplicates reciprocal partnership links and rejects duplicate person IDs", () => {
    expect(
      importRows(
        [
          ["ID", "Name", "ID Partner"],
          ["A", "Ana", "B"],
          ["B", "Luis", "A"],
        ],
        "Tree",
      ).tree.partnerships,
    ).toHaveLength(1);
    expect(() =>
      importRows(
        [
          ["ID", "Name"],
          ["A", "Ana"],
          ["A", "Luis"],
        ],
        "Tree",
      ),
    ).toThrow(/repetidos/);
  });
  it("never overwrites colliding IDs when merging", () => {
    expect(() => mergeTrees(demoTree(), demoTree())).toThrow(/identificadores/);
  });
  it("reads CSV separators, quoted multiline notes, Spanish headers and legacy encoding", async () => {
    for (const delimiter of [",", ";", "\t"]) {
      const csv =
        ["ID", "Nombre", "Primer apellido", "Historias"].join(delimiter) +
        "\n" +
        ["A", "Concepción", "Muñoz", '"Primera línea\nSegunda línea"'].join(
          delimiter,
        );
      const imported = await readSpreadsheet(new File([csv], "familia.csv"));
      expect(imported.tree.people[0].name).toBe("Concepción");
      expect(imported.tree.people[0].stories).toBe(
        "Primera línea\nSegunda línea",
      );
    }
    const bytes = Buffer.from(
      "ID;Name;Country of Birth\nA;Ana;España",
      "latin1",
    );
    const imported = await readSpreadsheet(new File([bytes], "familia.csv"));
    expect(imported.tree.people[0].birthCountry).toBe("España");
  });
  it.skipIf(!fs.existsSync(".private/reference.xlsx"))(
    "imports the supplied real workbook without dropping any source record",
    async () => {
      const XLSX = await import("xlsx");
      const workbook = XLSX.read(fs.readFileSync(".private/reference.xlsx"), {
        type: "buffer",
      });
      const rows = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets.Family, {
        header: 1,
        defval: null,
      });
      const result = importRows(rows, "Familia");
      expect(result.sourceCount).toBe(69);
      expect(result.placeholderCount).toBe(8);
      expect(result.tree.people).toHaveLength(77);
      validateTree(result.tree);
      const layout = buildLayout(result.tree);
      const positions = layout.nodes.filter((n) => n.type === "person");
      for (let i = 0; i < positions.length; i++)
        for (let j = i + 1; j < positions.length; j++) {
          if (positions[i].position.y === positions[j].position.y)
            expect(
              Math.abs(positions[i].position.x - positions[j].position.x),
            ).toBeGreaterThan(CARD_WIDTH);
        }
      for (const person of result.tree.people)
        for (const parent of person.parents)
          expect(layout.levels.get(parent)!).toBeLessThan(
            layout.levels.get(person.id)!,
          );
    },
  );
});
describe("Portable ZIP backups", () => {
  it("round-trips every field, multiple relationships, metadata and photo bytes", async () => {
    const tree = demoTree();
    tree.people[0].photo =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
    tree.people[0].extras = {
      "Documento original": "Texto con ñ, tildes y 漢字",
    };
    tree.partnerships.push({
      id: "second",
      a: "manuel",
      b: "carmen",
      status: "divorced",
      date: { year: 1958 },
      notes: "Notas de la unión",
    });
    const bytes = await createBackup(tree);
    const restored = await readBackup(bytes);
    expect(restored).toEqual(tree);
    const files = await JSZip.loadAsync(bytes);
    expect(files.file("photos/0.png")).not.toBeNull();
  });
  it("rejects foreign ZIPs, unsupported versions and missing photos atomically", async () => {
    const zip = new JSZip();
    zip.file("unrelated.txt", "hello");
    await expect(
      readBackup(await zip.generateAsync({ type: "uint8array" })),
    ).rejects.toThrow(/manifest/);
    zip.file(
      "manifest.json",
      JSON.stringify({ format: "raices", version: 5, tree: emptyTree() }),
    );
    await expect(
      readBackup(await zip.generateAsync({ type: "uint8array" })),
    ).rejects.toThrow(/versión/);
    const tree = demoTree();
    const invalid = {
      ...tree,
      people: tree.people.map((p) => ({ ...p, photoFile: "photos/0.png" })),
    };
    zip.file(
      "manifest.json",
      JSON.stringify({ format: "raices", version: 1, tree: invalid }),
    );
    await expect(
      readBackup(await zip.generateAsync({ type: "uint8array" })),
    ).rejects.toThrow(/incompleta/);
    await expect(readBackup(new Uint8Array([1, 2, 3]))).rejects.toThrow(
      /dañado/,
    );
  });
});
describe("Generation layout", () => {
  it("puts parents above children, couples together, with no overlapping cards", () => {
    const tree = demoTree();
    const layout = buildLayout(tree);
    for (const person of tree.people)
      for (const parent of person.parents)
        expect(layout.levels.get(parent)!).toBeLessThan(
          layout.levels.get(person.id)!,
        );
    const people = layout.nodes.filter((n) => n.type === "person");
    for (let i = 0; i < people.length; i++)
      for (let j = i + 1; j < people.length; j++) {
        if (people[i].position.y === people[j].position.y)
          expect(
            Math.abs(people[i].position.x - people[j].position.x),
          ).toBeGreaterThan(CARD_WIDTH);
      }
    for (const r of tree.partnerships)
      expect(layout.levels.get(r.a)).toBe(layout.levels.get(r.b));
  });
});
