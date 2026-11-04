import { t } from "./i18n";
import { useEffect, useState } from "react";
import {
  FileArchive,
  GitBranch,
  LoaderCircle,
  Plus,
  Trash2,
} from "lucide-react";
import { Modal } from "./components";
import { fullName, validateTree, type FamilyTree } from "./model";
import { listStoredTrees, loadStoredTree, type TreeSummary } from "./storage";
import { addSelectionToTree } from "./selection";
import { exportBackup } from "./backup";

type Props = {
  tree: FamilyTree;
  selection: FamilyTree | null;
  onPersist: (tree: FamilyTree, activate?: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<FamilyTree | undefined>;
  onOpen: (tree: FamilyTree) => void;
  onNew: () => void;
  onSaved: (message: string) => void;
  onClose: () => void;
};

export default function CollectionDialog({
  tree,
  selection,
  onPersist,
  onDelete,
  onOpen,
  onNew,
  onSaved,
  onClose,
}: Props) {
  const [trees, setTrees] = useState<TreeSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [mode, setMode] = useState("new");
  const [title, setTitle] = useState(selection?.title ?? "");
  const [target, setTarget] = useState("");
  const [retry, setRetry] = useState(0);
  const [pendingDelete, setPendingDelete] = useState<TreeSummary | null>(null);
  useEffect(() => {
    let disposed = false;
    setLoading(true);
    setError("");
    onPersist(tree)
      .then(() => listStoredTrees())
      .then((items) => {
        if (disposed) return;
        setTrees(items);
        setTarget(items.find((item) => item.id !== tree.id)?.id ?? "");
      })
      .catch((problem: Error) => {
        if (!disposed) setError(problem.message);
      })
      .finally(() => {
        if (!disposed) setLoading(false);
      });
    return () => {
      disposed = true;
    };
  }, [tree, onPersist, retry]);
  const working = loading || !!busy;
  const act = async (message: string, action: () => Promise<void>) => {
    setBusy(message);
    setError("");
    try {
      await action();
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy("");
    }
  };
  const draft = () => {
    const candidate = {
      ...selection!,
      title: title.trim(),
      updatedAt: new Date().toISOString(),
    };
    validateTree(candidate);
    return candidate;
  };
  return (
    <Modal
      title={
        pendingDelete
          ? t("Eliminar árbol")
          : selection
            ? t("Guardar selección")
            : t("Mis árboles")
      }
      subtitle={
        pendingDelete
          ? `«${pendingDelete.title}» · ${pendingDelete.peopleCount} ${t("personas")}`
          : selection
            ? t("{0} {1}. El árbol actual se conserva.", [
                selection.people.length,
                selection.people.length === 1
                  ? t("persona seleccionada")
                  : t("personas seleccionadas"),
              ])
            : t("Tu colección guardada en este dispositivo.")
      }
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      {loading && (
        <p className="collection-progress" role="status">
          <LoaderCircle className="spin" size={18} /> {t("Abriendo colección…")}
        </p>
      )}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      {!loading && !trees.length && error && (
        <button
          className="button secondary"
          onClick={() => setRetry((value) => value + 1)}
        >
          {t("Reintentar")}
        </button>
      )}
      {pendingDelete ? (
        <div className="delete-tree-confirmation">
          <p>
            {t(
              "Se eliminará este árbol de la colección de este dispositivo, con sus fichas, relaciones y fotografías. Los demás árboles y las copias ZIP se conservarán.",
            )}
          </p>
          <p className="field-help">
            {t(
              "Esta eliminación no se puede deshacer. Puedes exportar una copia antes de borrarlo. Si es el último árbol, se abrirá uno vacío.",
            )}
          </p>
          <button
            className="button secondary"
            disabled={working}
            onClick={() =>
              void act(t("Preparando copia ZIP…"), async () => {
                await exportBackup(await loadStoredTree(pendingDelete.id));
              })
            }
          >
            <FileArchive size={16} /> {t("Exportar copia ZIP")}
          </button>
          <div className="modal-actions">
            <button
              className="button secondary"
              disabled={working}
              onClick={() => {
                setPendingDelete(null);
                setError("");
              }}
            >
              {t("Cancelar")}
            </button>
            <button
              className="button danger-button"
              disabled={working}
              onClick={() =>
                void act(t("Eliminando árbol…"), async () => {
                  const replacement = await onDelete(pendingDelete.id);
                  if (replacement) onOpen(replacement);
                  else {
                    setTrees(await listStoredTrees());
                    setPendingDelete(null);
                  }
                })
              }
            >
              <Trash2 size={16} /> {t("Eliminar árbol")}
            </button>
          </div>
        </div>
      ) : !selection ? (
        <>
          <div className="collection-list">
            {trees.map((item) => (
              <div className="collection-row" key={item.id}>
                <button
                  className="collection-item"
                  disabled={working || item.id === tree.id}
                  aria-label={
                    item.id === tree.id
                      ? t("{0}, árbol abierto", [item.title])
                      : t("Abrir {0}", [item.title])
                  }
                  onClick={() =>
                    void act(t("Abriendo árbol…"), async () => {
                      const next = await loadStoredTree(item.id);
                      await onPersist(next);
                      onOpen(next);
                    })
                  }
                >
                  <GitBranch size={23} />
                  <span>
                    <strong>{item.title}</strong>
                    <small>
                      {item.peopleCount}{" "}
                      {item.peopleCount === 1 ? t("persona") : t("personas")}
                    </small>
                  </span>
                  <span className="collection-open">
                    {item.id === tree.id ? t("Abierto") : t("Abrir")}
                  </span>
                </button>
                <button
                  className="icon-button danger collection-delete"
                  disabled={working}
                  aria-label={t("Eliminar {0}", [item.title])}
                  title={t("Eliminar {0}", [item.title])}
                  onClick={() => {
                    setPendingDelete(item);
                    setError("");
                  }}
                >
                  <Trash2 size={18} />
                </button>
              </div>
            ))}
          </div>
          <div className="modal-actions">
            <button
              className="button secondary"
              disabled={working}
              onClick={onClose}
            >
              {t("Cerrar")}
            </button>
            <button
              className="button primary"
              disabled={working || !trees.length}
              onClick={onNew}
            >
              <Plus size={16} /> {t("Nuevo árbol")}
            </button>
          </div>
        </>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (working || !trees.length) return;
            void act(t("Guardando selección…"), async () => {
              if (mode === "new") {
                const next = draft();
                await onPersist(next, false);
                onSaved(
                  t("Selección guardada como «{0}» en tu colección.", [
                    next.title,
                  ]),
                );
              } else {
                if (!target)
                  throw new Error(t("Selecciona un árbol de destino."));
                const next = addSelectionToTree(
                  await loadStoredTree(target),
                  selection,
                );
                await onPersist(next, false);
                onSaved(t("Selección añadida a «{0}».", [next.title]));
              }
            });
          }}
        >
          <p className="field-help selection-description">
            {t(
              "Se guardan solo las personas seleccionadas y las relaciones entre ellas, con sus fotografías y recuerdos.",
            )}
          </p>
          <p className="selection-names">
            {selection.people.slice(0, 4).map(fullName).join(" · ")}
            {selection.people.length > 4 ? "…" : ""}
          </p>
          <label className="field">
            {t("Guardar en")}
            <select
              aria-label={t("Destino de la selección")}
              value={mode}
              disabled={working}
              onChange={(event) => setMode(event.target.value)}
            >
              <option value="new">{t("Un nuevo árbol de la colección")}</option>
              <option value="existing">
                {t("Otro árbol de la colección")}
              </option>
            </select>
          </label>
          {mode === "new" ? (
            <label className="field">
              {t("Nombre del nuevo árbol")}
              <input
                required
                maxLength={120}
                value={title}
                disabled={working}
                onChange={(event) => setTitle(event.target.value)}
              />
            </label>
          ) : (
            <>
              <label className="field">
                {t("Árbol de destino")}
                <select
                  required
                  aria-label={t("Árbol de destino")}
                  value={target}
                  disabled={working}
                  onChange={(event) => setTarget(event.target.value)}
                >
                  <option value="">{t("Seleccionar árbol…")}</option>
                  {trees
                    .filter((item) => item.id !== tree.id)
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.title} · {item.peopleCount}{" "}
                        {item.peopleCount === 1 ? t("persona") : t("personas")}
                      </option>
                    ))}
                </select>
              </label>
              {!trees.some((item) => item.id !== tree.id) && (
                <p className="field-help">
                  {t(
                    "Crea otro árbol desde Mis árboles para poder añadirle esta selección.",
                  )}
                </p>
              )}
              <p className="field-help">
                {t(
                  "Los identificadores repetidos se indican como conflicto; no se sobrescriben las fichas existentes.",
                )}
              </p>
            </>
          )}
          <div className="modal-actions selection-actions">
            {mode === "new" && (
              <button
                type="button"
                className="button secondary"
                disabled={working || !title.trim()}
                onClick={() =>
                  void act(t("Preparando ZIP…"), async () => {
                    await exportBackup(draft());
                  })
                }
              >
                <FileArchive size={16} /> {t("Exportar ZIP")}
              </button>
            )}
            <button
              className="button primary"
              disabled={
                working ||
                !trees.length ||
                (mode === "new" ? !title.trim() : !target)
              }
              type="submit"
            >
              {mode === "new"
                ? t("Guardar en colección")
                : t("Añadir al árbol")}
            </button>
          </div>
        </form>
      )}
      {busy && (
        <p className="collection-progress" role="status">
          <LoaderCircle className="spin" size={18} />
          {busy}
        </p>
      )}
    </Modal>
  );
}
