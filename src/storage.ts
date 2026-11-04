import { t } from "./i18n";
import { openDB } from "idb";
import { emptyTree, validateTree, type FamilyTree } from "./model";

export type TreeSummary = {
  id: string;
  title: string;
  peopleCount: number;
  updatedAt: string;
};
const summary = (tree: FamilyTree): TreeSummary => ({
  id: tree.id,
  title: tree.title,
  peopleCount: tree.people.length,
  updatedAt: tree.updatedAt,
});
const treeKey = (id: string) => `tree:${id}`;

const database = () =>
  openDB("raices-local", 2, {
    upgrade(db, oldVersion, _newVersion, transaction) {
      if (oldVersion < 1) db.createObjectStore("trees");
      if (oldVersion < 2) {
        const index = db.createObjectStore("tree-index", { keyPath: "id" });
        const trees = transaction.objectStore("trees");
        // The upgrade transaction preserves the previous database if migration fails.
        void trees
          .get("current")
          .then(async (saved: FamilyTree | undefined) => {
            if (!saved) return;
            validateTree(saved);
            await Promise.all([
              trees.put(saved, treeKey(saved.id)),
              trees.put(saved.id, "current"),
              index.put(summary(saved)),
            ]);
          })
          .catch(() => {
            try {
              transaction.abort();
            } catch {
              /* Already aborted by IndexedDB. */
            }
          });
      }
    },
  });
export async function loadTree(): Promise<FamilyTree | undefined> {
  const db = await database();
  try {
    const current = await db.get("trees", "current");
    return typeof current === "string"
      ? await db.get("trees", treeKey(current))
      : current;
  } finally {
    db.close();
  }
}
export async function loadStoredTree(id: string): Promise<FamilyTree> {
  const db = await database();
  try {
    const tree = await db.get("trees", treeKey(id));
    if (!tree)
      throw new Error(t("Este árbol ya no está disponible en la colección."));
    validateTree(tree);
    return tree;
  } finally {
    db.close();
  }
}
export async function listStoredTrees(): Promise<TreeSummary[]> {
  const db = await database();
  try {
    const trees: TreeSummary[] = await db.getAll("tree-index");
    return trees.sort(
      (a, b) =>
        b.updatedAt.localeCompare(a.updatedAt) ||
        a.title.localeCompare(b.title, "es"),
    );
  } finally {
    db.close();
  }
}
export async function saveTree(
  tree: FamilyTree,
  activate = true,
): Promise<void> {
  validateTree(tree);
  const db = await database();
  try {
    const tx = db.transaction(["trees", "tree-index"], "readwrite");
    await tx.objectStore("trees").put(tree, treeKey(tree.id));
    await tx.objectStore("tree-index").put(summary(tree));
    if (activate) await tx.objectStore("trees").put(tree.id, "current");
    await tx.done;
  } finally {
    db.close();
  }
}

/** Delete the record and its index atomically, choosing a safe active tree. */
export async function deleteStoredTree(
  id: string,
): Promise<FamilyTree | undefined> {
  const db = await database();
  const tx = db.transaction(["trees", "tree-index"], "readwrite");
  try {
    const trees = tx.objectStore("trees"),
      index = tx.objectStore("tree-index");
    if (!(await trees.get(treeKey(id))))
      throw new Error(t("Este árbol ya no está en la colección."));
    const current = await trees.get("current");
    let replacement: FamilyTree | undefined;
    if (current === id) {
      const others: TreeSummary[] = (await index.getAll()).filter(
        (item: TreeSummary) => item.id !== id,
      );
      others.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      replacement = others.length
        ? await trees.get(treeKey(others[0].id))
        : emptyTree();
      if (!replacement)
        throw new Error(t("No se ha podido abrir el árbol de sustitución."));
      validateTree(replacement);
      await trees.put(replacement, treeKey(replacement.id));
      await index.put(summary(replacement));
      await trees.put(replacement.id, "current");
    }
    await trees.delete(treeKey(id));
    await index.delete(id);
    await tx.done;
    return replacement;
  } catch (error) {
    try {
      tx.abort();
    } catch {
      /* Already finished. */
    }
    await tx.done.catch(() => undefined);
    throw error;
  } finally {
    db.close();
  }
}
