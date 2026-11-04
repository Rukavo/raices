import { t } from "./i18n";
import JSZip from "jszip";
import { Capacitor } from "@capacitor/core";
import { validateTree, type FamilyTree, type Person } from "./model";

type ArchivedPerson = Omit<Person, "photo"> & { photoFile?: string };
type Manifest = {
  format: "raices";
  version: 1;
  exportedAt: string;
  tree: Omit<FamilyTree, "people"> & { people: ArchivedPerson[] };
};
const MAX_ARCHIVE = 100 * 1024 * 1024;
const MAX_EXPANDED = 250 * 1024 * 1024;
export async function createBackup(tree: FamilyTree): Promise<Uint8Array> {
  validateTree(tree);
  const zip = new JSZip();
  const people: ArchivedPerson[] = tree.people.map((p, index) => {
    const { photo, ...rest } = p;
    if (!photo) return rest;
    const match = photo.match(/^data:image\/(png|jpeg|webp);base64,(.+)$/)!;
    const photoFile = `photos/${index}.${match[1] === "jpeg" ? "jpg" : match[1]}`;
    zip.file(photoFile, match[2], { base64: true, compression: "STORE" });
    return { ...rest, photoFile };
  });
  const manifest: Manifest = {
    format: "raices",
    version: 1,
    exportedAt: new Date().toISOString(),
    tree: { ...tree, people },
  };
  zip.file("manifest.json", JSON.stringify(manifest, null, 2));
  zip.file(
    "LEEME.txt",
    t(
      "Copia de seguridad de Raíces\n\nEn otro dispositivo, abre Raíces y elige Importar > selecciona este ZIP > Restaurar árbol.\nEl archivo incluye todos los datos, relaciones y fotografías. No es necesario descomprimirlo.\n",
    ),
  );
  const bytes = await zip.generateAsync({
    type: "uint8array",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });
  checkArchiveSize(bytes);
  return bytes;
}
// Inspect the central directory before decompression to enforce allocation limits.
function checkArchiveSize(bytes: Uint8Array) {
  if (bytes.byteLength > MAX_ARCHIVE)
    throw new Error(t("La copia ZIP supera los 100 MB."));
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  while (
    end >= Math.max(0, bytes.length - 65557) &&
    view.getUint32(end, true) !== 0x06054b50
  )
    end--;
  if (end < Math.max(0, bytes.length - 65557))
    throw new Error(t("El archivo ZIP está incompleto o dañado."));
  const count = view.getUint16(end + 10, true);
  if (count === 65535 || view.getUint16(end + 4, true) !== 0 || count > 10003)
    throw new Error(t("El ZIP tiene un formato o tamaño no compatible."));
  let offset = view.getUint32(end + 16, true);
  let total = 0;
  for (let i = 0; i < count; i++) {
    if (offset + 46 > end || view.getUint32(offset, true) !== 0x02014b50)
      throw new Error(t("El índice del ZIP está dañado."));
    total += view.getUint32(offset + 24, true);
    if (total > MAX_EXPANDED)
      throw new Error(
        t("El contenido del ZIP supera los 250 MB al descomprimirlo."),
      );
    offset +=
      46 +
      view.getUint16(offset + 28, true) +
      view.getUint16(offset + 30, true) +
      view.getUint16(offset + 32, true);
  }
}
export async function readBackup(bytes: Uint8Array): Promise<FamilyTree> {
  checkArchiveSize(bytes);
  const zip = await JSZip.loadAsync(bytes, { checkCRC32: true });
  const file = zip.file("manifest.json");
  if (!file)
    throw new Error(
      t("Este ZIP no es una copia de Raíces: falta manifest.json."),
    );
  const manifest: Manifest = JSON.parse(await file.async("string"));
  if (
    manifest.format !== "raices" ||
    manifest.version !== 1 ||
    !manifest.tree ||
    !Array.isArray(manifest.tree.people)
  )
    throw new Error(
      t("La copia de seguridad tiene un formato o versión no compatible."),
    );
  const people: Person[] = [];
  for (const archived of manifest.tree.people) {
    const { photoFile, ...person } = archived;
    let photo: string | undefined;
    if (photoFile) {
      if (!/^photos\/[0-9]+\.(png|jpg|webp)$/.test(photoFile))
        throw new Error(t("La ruta de una fotografía no es válida."));
      const photoEntry = zip.file(photoFile);
      if (!photoEntry)
        throw new Error(t("La copia está incompleta: falta {0}.", [photoFile]));
      photo = `data:image/${photoFile.endsWith(".jpg") ? "jpeg" : photoFile.split(".").pop()};base64,${await photoEntry.async("base64")}`;
    }
    people.push({ ...person, photo } as Person);
  }
  const tree: FamilyTree = { ...manifest.tree, people };
  validateTree(tree);
  return tree;
}
export async function exportBackup(tree: FamilyTree): Promise<void> {
  const bytes = await createBackup(tree);
  const name = `Raices-${tree.title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]/g, "-")
    .slice(0, 60)}-${new Date().toISOString().slice(0, 10)}.zip`;
  if (Capacitor.isNativePlatform()) {
    const { Filesystem, Directory } = await import("@capacitor/filesystem");
    const { Share } = await import("@capacitor/share");
    const chunks: string[] = [];
    for (let offset = 0; offset < bytes.length; offset += 32768)
      chunks.push(
        String.fromCharCode(...bytes.subarray(offset, offset + 32768)),
      );
    const { uri } = await Filesystem.writeFile({
      path: name,
      data: btoa(chunks.join("")),
      directory: Directory.Cache,
    });
    await Share.share({
      title: t("Copia de seguridad de Raíces"),
      url: uri,
      dialogTitle: t("Guardar o enviar el árbol familiar"),
    });
  } else {
    const url = URL.createObjectURL(
      new Blob([bytes as BlobPart], { type: "application/zip" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = name;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
}
