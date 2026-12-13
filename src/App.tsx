import { t, useLanguage, setLanguage } from "./i18n";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  ArrowDownToLine,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CloudOff,
  Download,
  FileArchive,
  FileSpreadsheet,
  GitBranch,
  Heart,
  HelpCircle,
  Leaf,
  LoaderCircle,
  MapPin,
  Menu,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Undo2,
  Upload,
  Users,
  X,
  AlertCircle,
  Pencil,
} from "lucide-react";
import TreeCanvas, { Avatar } from "./TreeCanvas";
import PersonEditor from "./PersonEditor";
import CollectionDialog from "./CollectionDialog";
import { Modal } from "./components";
import {
  branchOf,
  emptyPerson,
  emptyTree,
  formatDate,
  fullName,
  lifeYears,
  normalize,
  uid,
  validateTree,
  type FamilyTree,
  type Person,
} from "./model";
import { demoTree } from "./demo";
import { deleteStoredTree, loadTree, saveTree } from "./storage";
import { readSpreadsheet, type ImportResult } from "./import";
import { exportBackup, readBackup } from "./backup";
import { buildLayout } from "./layout";
import { addRelatedPerson, type NewRelation } from "./familyActions";
import { movePeople } from "./arrangement";
import { addSelectionToTree, treeFromSelection } from "./selection";
import { automaticPosition, orientationOf, positionField } from "./layoutAxes";

type Preview = ImportResult & { backup: boolean; filename: string };
type Toast = { message: string; error?: boolean; undoable?: boolean } | null;
type View = "tree" | "people" | "memories";

function AddPerson({
  tree,
  referenceId,
  onAdd,
  onClose,
}: {
  tree: FamilyTree;
  referenceId: string | null;
  onAdd: (p: Person, relation: NewRelation, reference: string) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [lastName1, setLastName1] = useState("");
  const [lastName2, setLastName2] = useState("");
  const [year, setYear] = useState("");
  const [reference, setReference] = useState(
    referenceId ?? tree.people[0]?.id ?? "",
  );
  const [relation, setRelation] = useState<NewRelation>(
    referenceId ? "child" : "none",
  );
  const siblingReference = tree.people.find((p) => p.id === reference);
  const missingSiblingParents =
    relation === "sibling" && !siblingReference?.parents.length;
  return (
    <Modal title={t("Añadir persona")} onClose={onClose}>
      <form
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          if (!name.trim()) return;
          const p = {
            ...emptyPerson(),
            name: name.trim(),
            lastName1: lastName1.trim(),
            lastName2: lastName2.trim(),
            birth: year ? { year: Number(year) } : {},
          };
          onAdd(p, relation, reference);
        }}
      >
        <label className="field">
          {t("Nombre")} <span className="required">*</span>
          <input
            required
            autoComplete="off"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={t("¿Cómo se llama?")}
            autoFocus
          />
        </label>
        <div className="form-grid">
          <label className="field">
            {t("Primer apellido")}
            <input
              value={lastName1}
              onChange={(event) => setLastName1(event.target.value)}
            />
          </label>
          <label className="field">
            {t("Segundo apellido")}
            <input
              value={lastName2}
              onChange={(event) => setLastName2(event.target.value)}
            />
          </label>
        </div>
        <label className="field">
          {t("Año de nacimiento")}
          <input
            type="number"
            min="1"
            max="9999"
            value={year}
            placeholder={t("Opcional")}
            onChange={(event) => setYear(event.target.value)}
          />
        </label>
        {tree.people.length > 0 && (
          <>
            <div className="form-section-title">
              {t("Su lugar en la familia")}
            </div>
            <label className="field">
              {t("Relación")}
              <select
                aria-label={t("Relación")}
                value={relation}
                onChange={(event) =>
                  setRelation(event.target.value as NewRelation)
                }
              >
                <option value="none">
                  {t("Añadir sin relación por ahora")}
                </option>
                <option value="child">{t("Hijo o hija de…")}</option>
                <option value="sibling">{t("Hermano o hermana de…")}</option>
                <option value="parent">{t("Progenitor de…")}</option>
                <option value="married">{t("Cónyuge de…")}</option>
                <option value="partner">{t("Pareja de…")}</option>
              </select>
            </label>
            {relation !== "none" && (
              <label className="field">
                {t("Persona de referencia")}
                <select
                  aria-label={t("Persona de referencia")}
                  required
                  value={reference}
                  onChange={(event) => setReference(event.target.value)}
                >
                  {tree.people.map((p) => (
                    <option key={p.id} value={p.id}>
                      {fullName(p)} · {p.id}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {relation === "child" && (
              <p className="field-help">
                {t("Podrás añadir el segundo progenitor en su ficha.")}
              </p>
            )}
            {relation === "sibling" && (
              <div
                className={
                  missingSiblingParents
                    ? "import-notice sibling-notice"
                    : "new-person-banner sibling-notice"
                }
                role="status"
              >
                <Users size={19} />
                <span>
                  {missingSiblingParents
                    ? t(
                        "Esta persona todavía no tiene progenitores registrados. Completa su ficha primero para poder vincular hermanos.",
                      )
                    : t("Compartirá los progenitores registrados: {0}.", [
                        siblingReference!.parents
                          .map((id) => {
                            const parent = tree.people.find((p) => p.id === id);
                            return parent ? fullName(parent) : id;
                          })
                          .join(t(" y ")),
                      ])}
                </span>
              </div>
            )}
          </>
        )}
        <div className="modal-actions">
          <button type="button" className="button secondary" onClick={onClose}>
            {t("Cancelar")}
          </button>
          <button
            className="button primary"
            type="submit"
            disabled={missingSiblingParents}
          >
            <Plus size={17} /> {t("Añadir al árbol")}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function App() {
  const language = useLanguage();
  const [tree, setTree] = useState<FamilyTree | null>(null);
  const [view, setView] = useState<View>("tree");
  const [selected, setSelected] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [branch, setBranch] = useState<Set<string> | null>(null);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [importMode, setImportMode] = useState("replace");
  const [busy, setBusy] = useState("");
  const [help, setHelp] = useState(false);
  const [treeModal, setTreeModal] = useState<"new" | "edit" | null>(null);
  const [collectionMode, setCollectionMode] = useState<
    "browse" | "selection" | null
  >(null);
  const [selectionTree, setSelectionTree] = useState<FamilyTree | null>(null);
  const [titleDraft, setTitleDraft] = useState("");
  const [descriptionDraft, setDescriptionDraft] = useState("");
  const [deletePerson, setDeletePerson] = useState<Person | null>(null);
  const [mobileNav, setMobileNav] = useState(false);
  const [toast, setToast] = useState<Toast>(null);
  const [saveStatus, setSaveStatus] = useState("loading");
  const [storageFailure, setStorageFailure] = useState("");
  const [persistenceEnabled, setPersistenceEnabled] = useState(true);
  const [historyCount, setHistoryCount] = useState(0);
  const history = useRef<FamilyTree[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const searchBox = useRef<HTMLInputElement>(null);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const revision = useRef(0);
  const deletedTrees = useRef(new Set<string>());
  const notify = (message: string, error = false, undoable = false) =>
    setToast({ message, error, undoable });
  const persist = useCallback(
    async (next: FamilyTree, activate = true) => {
      if (!persistenceEnabled)
        throw new Error(
          t(
            "Reintenta abrir los datos locales antes de modificar la colección.",
          ),
        );
      if (deletedTrees.current.has(next.id))
        throw new Error(t("Este árbol se ha eliminado."));
      const current = ++revision.current;
      setSaveStatus("saving");
      const write = saveQueue.current
        .catch(() => undefined)
        .then(() => saveTree(next, activate));
      saveQueue.current = write;
      try {
        await write;
        if (current === revision.current) {
          setSaveStatus("saved");
          setStorageFailure("");
        }
      } catch (error) {
        if (current === revision.current) {
          setSaveStatus("error");
          setStorageFailure(
            t("No se ha podido guardar en la colección: {0}", [
              (error as Error).message,
            ]),
          );
        }
        throw error;
      }
    },
    [persistenceEnabled],
  );
  const removeTree = async (id: string) => {
    deletedTrees.current.add(id);
    const current = ++revision.current;
    setSaveStatus("saving");
    const removal = saveQueue.current
      .catch(() => undefined)
      .then(() => deleteStoredTree(id));
    saveQueue.current = removal.then(
      () => undefined,
      () => undefined,
    );
    try {
      const replacement = await removal;
      history.current = [];
      setHistoryCount(0);
      if (current === revision.current) setSaveStatus("saved");
      notify(t("Árbol eliminado de la colección."));
      return replacement;
    } catch (error) {
      deletedTrees.current.delete(id);
      if (current === revision.current) setSaveStatus("error");
      throw error;
    }
  };
  useEffect(() => {
    let disposed = false;
    loadTree()
      .then((saved) => {
        if (disposed) return;
        if (saved) validateTree(saved);
        setTree(saved ?? demoTree());
      })
      .catch((error: Error) => {
        if (disposed) return;
        setPersistenceEnabled(false);
        setStorageFailure(
          t("No se han podido abrir los datos locales: {0}", [error.message]),
        );
        setTree(emptyTree());
      });
    return () => {
      disposed = true;
    };
  }, []);
  useEffect(() => {
    if (!tree || !persistenceEnabled) return;
    const current = ++revision.current;
    setSaveStatus("saving");
    const timer = setTimeout(() => {
      saveQueue.current = saveQueue.current
        .catch(() => undefined)
        .then(() =>
          deletedTrees.current.has(tree.id) ? undefined : saveTree(tree),
        )
        .then(() => {
          if (current === revision.current) {
            setSaveStatus("saved");
            setStorageFailure("");
          }
        })
        .catch((error: Error) => {
          if (current === revision.current) {
            setSaveStatus("error");
            setStorageFailure(
              t(
                "No se han podido guardar los cambios: {0}. Exporta un ZIP para conservarlos.",
                [error.message],
              ),
            );
          }
        });
    }, 200);
    return () => clearTimeout(timer);
  }, [tree, persistenceEnabled]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), toast.error ? 9000 : 4500);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    const preventExit = (event: BeforeUnloadEvent) => {
      if (saveStatus === "saving" || saveStatus === "error" || busy) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", preventExit);
    return () => window.removeEventListener("beforeunload", preventExit);
  }, [saveStatus, busy]);
  const commit = (next: FamilyTree, keepHistory = true): boolean => {
    try {
      validateTree(next);
    } catch (error) {
      notify((error as Error).message, true);
      return false;
    }
    if (tree && keepHistory) {
      history.current = [...history.current.slice(-19), tree];
      setHistoryCount(history.current.length);
    }
    deletedTrees.current.delete(next.id); // An explicit ZIP restoration may restore a deleted tree.
    setTree({ ...next, updatedAt: new Date().toISOString(), isDemo: false });
    return true;
  };
  const undo = () => {
    const previous = history.current.pop();
    if (!previous) return;
    setTree(
      tree?.id === previous.id
        ? { ...previous, orientation: tree.orientation }
        : previous,
    );
    setHistoryCount(history.current.length);
    setBranch(null);
    setSelected(null);
    notify(t("Cambio deshecho."));
  };
  const importFile = async (file: File) => {
    setBusy(t("Leyendo archivo…"));
    try {
      if (/\.zip$/i.test(file.name)) {
        if (file.size > 100 * 1024 * 1024)
          throw new Error(t("El ZIP supera los 100 MB."));
        const incoming = await readBackup(
          new Uint8Array(await file.arrayBuffer()),
        );
        setPreview({
          tree: incoming,
          backup: true,
          filename: file.name,
          warnings: [],
          sourceCount: incoming.people.length,
          placeholderCount: incoming.people.filter((p) => p.placeholder).length,
        });
      } else if (/\.(xlsx|xls|csv)$/i.test(file.name)) {
        const result = await readSpreadsheet(file);
        setPreview({ ...result, backup: false, filename: file.name });
      } else
        throw new Error(
          t(
            "Selecciona un archivo .xlsx, .xls, .csv o una copia .zip de Raíces.",
          ),
        );
      setImportMode("replace");
      setShowImport(true);
    } catch (error) {
      notify(t("No se pudo importar: {0}", [(error as Error).message]), true);
    } finally {
      setBusy("");
    }
  };
  const doExport = async () => {
    if (!tree) return;
    setBusy(t("Preparando copia ZIP…"));
    try {
      await exportBackup(tree);
      notify(t("Copia ZIP preparada con los datos, relaciones y fotografías."));
    } catch (error) {
      notify(
        t("No se completó la exportación: {0}", [(error as Error).message]),
        true,
      );
    } finally {
      setBusy("");
    }
  };
  const normalizedQuery = normalize(query);
  const matches = useMemo(
    () =>
      tree?.people.filter((p) =>
        normalize(
          `${fullName(p)} ${p.nickname} ${p.id} ${p.birthPlace}`,
        ).includes(normalizedQuery),
      ) ?? [],
    [tree, normalizedQuery],
  );
  const layout = useMemo(
    () => (tree ? buildLayout(tree) : null),
    [
      tree?.people.map((p) => `${p.id}:${p.parents.join(",")}`).join("|"),
      tree?.partnerships.map((r) => `${r.a}:${r.b}`).join("|"),
      tree?.orientation,
      tree?.people
        .map(
          (p) =>
            p[positionField(orientationOf(tree))]?.[
              orientationOf(tree) === "horizontal" ? "x" : "y"
            ],
        )
        .join("|"),
    ],
  );
  const person = tree?.people.find((p) => p.id === selected);
  const selectPerson = (id: string, center = false) => {
    setSelected(id);
    if (center) {
      setView("tree");
      setBranch(null);
      setFocusId(id);
    }
    setSearchOpen(false);
    setMobileNav(false);
  };
  const changeView = (next: View) => {
    setView(next);
    setMobileNav(false);
    setSearchOpen(false);
  };
  const openTreeModal = (mode: "new" | "edit") => {
    setTitleDraft(
      mode === "edit" ? (tree?.title ?? "") : t("Mi árbol familiar"),
    );
    setDescriptionDraft(mode === "edit" ? (tree?.description ?? "") : "");
    setTreeModal(mode);
    setMobileNav(false);
  };
  if (!tree)
    return (
      <div className="loading-screen">
        <Leaf size={38} />
        <h1>Raíces</h1>
        <span>{t("Cargando…")}</span>
      </div>
    );
  return (
    <div className={`app-shell ${person ? "has-editor" : ""}`}>
      {mobileNav && (
        <div className="nav-scrim" onClick={() => setMobileNav(false)} />
      )}
      <aside className={`sidebar ${mobileNav ? "is-open" : ""}`}>
        <a
          className="brand"
          href="#"
          onClick={(event) => {
            event.preventDefault();
            changeView("tree");
          }}
        >
          <span className="brand-mark">
            <img src="./icon.svg" alt="" />
          </span>
          <span>
            raíces<span className="brand-period">.</span>
          </span>
        </a>
        <button
          className="tree-switcher"
          aria-label={t("Abrir colección de árboles")}
          onClick={() => {
            setCollectionMode("browse");
            setMobileNav(false);
          }}
        >
          <span className="tree-monogram">
            {tree.title.charAt(0).toUpperCase()}
          </span>
          <span>
            <strong>{tree.title}</strong>
            <small>
              {tree.isDemo ? t("Árbol de ejemplo") : t("Árbol personal")}
            </small>
          </span>
          <ChevronDown size={15} />
        </button>
        <nav aria-label={t("Navegación principal")}>
          <button
            className={view === "tree" ? "active" : ""}
            onClick={() => changeView("tree")}
          >
            <GitBranch size={19} />
            <span>{t("Árbol familiar")}</span>
            <ChevronRight size={15} />
          </button>
          <button
            className={view === "people" ? "active" : ""}
            onClick={() => changeView("people")}
          >
            <Users size={19} />
            <span>{t("Personas")}</span>
            <span className="nav-count">{tree.people.length}</span>
          </button>
          <button
            className={view === "memories" ? "active" : ""}
            onClick={() => changeView("memories")}
          >
            <BookOpen size={19} />
            <span>{t("Memorias")}</span>
          </button>
        </nav>
        <div className="sidebar-divider" />
        <div className="sidebar-links">
          <button
            onClick={() => {
              setCollectionMode("browse");
              setMobileNav(false);
            }}
          >
            <GitBranch size={17} /> {t("Mis árboles")}
          </button>
          <button
            onClick={() => {
              setShowAdd(true);
              setMobileNav(false);
            }}
          >
            <Plus size={17} /> {t("Añadir persona")}
          </button>
          <button
            onClick={() => {
              setShowImport(true);
              setPreview(null);
              setMobileNav(false);
            }}
          >
            <Upload size={17} /> {t("Importar archivo")}
          </button>
          <button onClick={() => openTreeModal("new")}>
            <GitBranch size={17} /> {t("Nuevo árbol")}
          </button>
        </div>
        <div className="sidebar-bottom">
          <button
            className="button secondary full-width"
            disabled={!!busy}
            onClick={() => void doExport()}
          >
            <FileArchive size={16} />
            {t("Exportar copia ZIP")}
          </button>
          <button
            className="help-link"
            onClick={() => {
              setHelp(true);
              setMobileNav(false);
            }}
          >
            <HelpCircle size={17} /> {t("Ayuda")}
          </button>
        </div>
      </aside>
      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs">
            <button
              className="mobile-menu icon-button"
              onClick={() => setMobileNav(true)}
              aria-label={t("Abrir menú")}
            >
              <Menu size={21} />
            </button>
            <strong>
              {
                {
                  tree: t("Árbol familiar"),
                  people: t("Personas"),
                  memories: t("Memorias"),
                }[view]
              }
            </strong>
          </div>
          <div className="topbar-right">
            <label className="language-selector">
              <span className="sr-only">{t("Idioma")}</span>
              <select
                aria-label={t("Idioma")}
                value={language}
                onChange={(event) =>
                  setLanguage(event.target.value as "es" | "en")
                }
              >
                <option value="es" lang="es">
                  Español
                </option>
                <option value="en" lang="en">
                  English
                </option>
              </select>
            </label>
            <span
              className={`save-indicator ${saveStatus}`}
              title={
                saveStatus === "saved" ? t("Guardado en este dispositivo") : ""
              }
            >
              {saveStatus === "saved" ? (
                <CheckCircle2 size={14} />
              ) : saveStatus === "saving" ? (
                <LoaderCircle className="spin" size={14} />
              ) : (
                <CloudOff size={14} />
              )}
              <span>
                {saveStatus === "saved"
                  ? t("Guardado localmente")
                  : saveStatus === "saving"
                    ? t("Guardando…")
                    : t("Sin guardar")}
              </span>
            </span>
            <button
              className="icon-button undo-button"
              disabled={!historyCount}
              title={t("Deshacer último cambio")}
              aria-label={t("Deshacer último cambio")}
              onClick={undo}
            >
              <Undo2 size={18} />
            </button>
            <span className="profile-badge">
              <Leaf size={17} />
            </span>
          </div>
        </header>
        {storageFailure && (
          <div className="storage-alert" role="alert">
            <AlertCircle size={17} />
            <span>{storageFailure}</span>
            <button
              onClick={async () => {
                try {
                  if (!persistenceEnabled) {
                    const stored = await loadTree();
                    if (stored) {
                      validateTree(stored);
                      setTree(stored);
                    }
                    setPersistenceEnabled(true);
                  } else setTree({ ...tree });
                } catch (error) {
                  notify(
                    t("Los datos locales siguen sin estar disponibles: {0}", [
                      (error as Error).message,
                    ]),
                    true,
                  );
                }
              }}
            >
              {t("Reintentar")}
            </button>
            <button onClick={() => void doExport()}>{t("Exportar ZIP")}</button>
          </div>
        )}
        <div className="page-heading">
          <div className="heading-copy">
            <div className="title-line">
              <h1 title={view === "tree" ? tree.title : undefined}>
                {view === "tree"
                  ? tree.title
                  : view === "people"
                    ? t("Personas")
                    : t("Memorias")}
              </h1>
              {view === "tree" && (
                <button
                  className="icon-button edit-title"
                  title={t("Editar nombre del árbol")}
                  aria-label={t("Editar nombre del árbol")}
                  onClick={() => openTreeModal("edit")}
                >
                  <Pencil size={15} />
                </button>
              )}
              {tree.isDemo && (
                <span className="demo-badge">{t("Ejemplo")}</span>
              )}
            </div>
          </div>
          <div className="heading-actions">
            <button
              className="button secondary"
              aria-label={t("Importar")}
              onClick={() => {
                setPreview(null);
                setShowImport(true);
              }}
            >
              <Upload size={16} />
              <span>{t("Importar")}</span>
            </button>
            <button
              className="button primary"
              aria-label={t("Añadir persona")}
              onClick={() => setShowAdd(true)}
            >
              <Plus size={18} />
              <span>{t("Añadir persona")}</span>
            </button>
          </div>
        </div>
        <div className="tree-toolbar">
          <div className="tree-stats">
            <span>
              <Users size={16} />
              <strong>{tree.people.length}</strong> {t("personas")}
            </span>
            <i />
            <span>
              <GitBranch size={16} />
              <strong>{layout?.generations ?? 0}</strong> {t("generaciones")}
            </span>
            <i />
            <span className="unions-stat">
              <Heart size={16} />
              <strong>{tree.partnerships.length}</strong> {t("uniones")}
            </span>
          </div>
          <div className="search-area">
            <Search size={16} />
            <input
              ref={searchBox}
              aria-label={t("Buscar en la familia")}
              placeholder={t("Buscar en la familia…")}
              value={query}
              onFocus={() => setSearchOpen(true)}
              onChange={(event) => {
                setQuery(event.target.value);
                setSearchOpen(true);
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  setSearchOpen(false);
                  searchBox.current?.blur();
                }
                if (event.key === "Enter" && matches.length)
                  selectPerson(matches[0].id, true);
              }}
            />
            {query && (
              <button
                className="clear-search"
                aria-label={t("Borrar búsqueda")}
                onClick={() => setQuery("")}
              >
                <X size={14} />
              </button>
            )}
            {query && searchOpen && view === "tree" && (
              <div className="search-results">
                <div className="search-result-count">
                  {matches.length}{" "}
                  {matches.length === 1
                    ? t("persona encontrada")
                    : t("personas encontradas")}
                </div>
                {matches.slice(0, 8).map((p) => (
                  <button
                    className="relative-row"
                    key={p.id}
                    onClick={() => selectPerson(p.id, true)}
                  >
                    <Avatar person={p} size="small" />
                    <span>
                      <strong>{fullName(p)}</strong>
                      <small>{lifeYears(p) || p.id}</small>
                    </span>
                    <ArrowRight size={15} />
                  </button>
                ))}
                {!matches.length && (
                  <p>
                    {t(
                      "No hay coincidencias. Prueba con un nombre, lugar o ID.",
                    )}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
        <div className="content-area">
          {view === "tree" && (
            <TreeCanvas
              tree={tree}
              selected={selected}
              onSelect={(id) => selectPerson(id)}
              matches={query ? new Set(matches.map((p) => p.id)) : null}
              focusId={focusId}
              branch={branch}
              onClearBranch={() => setBranch(null)}
              onAdd={() => setShowAdd(true)}
              viewMode={tree.viewMode ?? "modern"}
              onViewModeChange={(viewMode) => {
                if (viewMode !== tree.viewMode) commit({ ...tree, viewMode });
              }}
              onOrientationChange={(orientation) => {
                if (orientation === orientationOf(tree)) return;
                setFocusId(null);
                setTree({ ...tree, orientation });
              }}
              onDeselect={() => setSelected(null)}
              onSaveSelection={(ids) => {
                try {
                  setSelectionTree(treeFromSelection(tree, ids));
                  setCollectionMode("selection");
                } catch (error) {
                  notify((error as Error).message, true);
                }
              }}
              onMove={(ids, delta) => {
                const next = movePeople(tree, ids, delta);
                if (next !== tree) commit(next);
              }}
              onResetLayout={() =>
                commit({
                  ...tree,
                  people: tree.people.map((p) =>
                    automaticPosition(p, orientationOf(tree)),
                  ),
                })
              }
            />
          )}
          {view === "people" && (
            <div className="people-view">
              <div className="list-heading">
                <span>
                  {matches.length} {t("personas en tu familia")}
                </span>
                <span>{t("Ordenadas por apellido")}</span>
              </div>
              <div className="people-list">
                {[...matches]
                  .sort((a, b) =>
                    `${a.lastName1} ${a.name}`.localeCompare(
                      `${b.lastName1} ${b.name}`,
                      language,
                    ),
                  )
                  .map((p) => (
                    <button
                      className="people-item"
                      key={p.id}
                      onClick={() => selectPerson(p.id)}
                    >
                      <Avatar person={p} />
                      <span className="people-name">
                        <strong>{fullName(p)}</strong>
                        <small>
                          {p.nickname ? `«${p.nickname}» · ` : ""}
                          {p.placeholder
                            ? t("Ficha pendiente")
                            : p.profession || p.id}
                        </small>
                      </span>
                      <span className="people-dates">
                        {lifeYears(p) || t("Fechas por añadir")}
                      </span>
                      <span className="people-place">
                        <MapPin size={14} />
                        {p.birthPlace || p.birthCountry || "—"}
                      </span>
                      <ChevronRight size={17} />
                    </button>
                  ))}
              </div>
              {!matches.length && (
                <p className="empty-message">
                  {t("No hay personas que coincidan con la búsqueda.")}
                </p>
              )}
            </div>
          )}
          {view === "memories" && (
            <div className="memories-view">
              <div className="memories-grid">
                {matches
                  .filter((p) => p.stories || p.photo)
                  .map((p) => (
                    <button
                      className="memory-card"
                      key={p.id}
                      onClick={() => selectPerson(p.id)}
                    >
                      {p.photo ? (
                        <img
                          className="memory-photo"
                          src={p.photo}
                          alt={fullName(p)}
                        />
                      ) : (
                        <div className="memory-quote">“</div>
                      )}
                      <div className="memory-body">
                        <p>{p.stories || t("Una imagen para recordar.")}</p>
                        <div>
                          <Avatar person={p} size="small" />
                          <span>
                            <strong>{fullName(p)}</strong>
                            <small>{p.birthPlace || lifeYears(p)}</small>
                          </span>
                        </div>
                      </div>
                    </button>
                  ))}
              </div>
              {!matches.some((p) => p.stories || p.photo) && (
                <div className="empty-message">
                  <BookOpen size={34} />
                  <h2>{t("Hay historias por contar")}</h2>
                  <p>
                    {t(
                      "Añade fotografías o recuerdos desde la ficha de una persona.",
                    )}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
      {person && (
        <PersonEditor
          key={person.id}
          person={person}
          tree={tree}
          onChange={(p) =>
            commit({
              ...tree,
              people: tree.people.map((existing) =>
                existing.id === p.id ? p : existing,
              ),
            })
          }
          onTreeChange={(next) => {
            if (commit(next)) setBranch(null);
          }}
          onClose={() => setSelected(null)}
          onSelect={(id) => selectPerson(id, view === "tree")}
          onAdd={() => setShowAdd(true)}
          onBranch={() => {
            setBranch(branchOf(person.id, tree));
            setView("tree");
            setSelected(null);
          }}
          onDelete={() => setDeletePerson(person)}
          onError={(message) => notify(message, true)}
        />
      )}
      <input
        type="file"
        ref={fileInput}
        hidden
        accept=".xlsx,.xls,.csv,.zip,application/zip,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void importFile(file);
        }}
      />
      {showAdd && (
        <AddPerson
          tree={tree}
          referenceId={selected}
          onClose={() => setShowAdd(false)}
          onAdd={(p, relation, reference) => {
            try {
              if (commit(addRelatedPerson(tree, p, relation, reference))) {
                setShowAdd(false);
                setSelected(p.id);
                setFocusId(p.id);
                setBranch(null);
                setView("tree");
                notify(
                  t("{0} ya forma parte del árbol.", [p.name]),
                  false,
                  true,
                );
              }
            } catch (error) {
              notify((error as Error).message, true);
            }
          }}
        />
      )}
      {showImport && (
        <Modal
          title={preview ? t("Revisar importación") : t("Importar árbol")}
          subtitle={
            preview
              ? preview.filename
              : t("Desde una hoja de cálculo o una copia de otro dispositivo.")
          }
          onClose={() => {
            if (!busy) {
              setShowImport(false);
              setPreview(null);
            }
          }}
          wide
        >
          {!preview ? (
            <>
              <button
                className="import-dropzone"
                disabled={!!busy}
                onClick={() => fileInput.current?.click()}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  const file = event.dataTransfer.files[0];
                  if (file) void importFile(file);
                }}
              >
                <span>
                  <Upload size={28} />
                </span>
                <strong>
                  {busy || t("Elige un archivo o arrástralo aquí")}
                </strong>
                <small>
                  {t("Excel .xlsx / .xls · CSV · Copia de Raíces .zip")}
                </small>
                <span className="button primary">
                  {t("Explorar archivos")} <ArrowRight size={16} />
                </span>
              </button>
              <div className="import-options">
                <div>
                  <FileSpreadsheet size={23} />
                  <h3>{t("Desde Excel o CSV")}</h3>
                  <p>
                    {t(
                      "Una fila por persona. Vincula parejas y progenitores con sus IDs. La generación es opcional.",
                    )}
                  </p>
                  <a
                    className="text-button"
                    href="./plantilla.csv"
                    download="Raices-plantilla.csv"
                  >
                    <Download size={14} /> {t("Descargar plantilla CSV")}
                  </a>
                </div>
                <div>
                  <FileArchive size={23} />
                  <h3>{t("Desde otro dispositivo")}</h3>
                  <p>
                    {t(
                      "Importa un ZIP exportado por Raíces. Recuperarás todas las fichas, uniones y fotografías.",
                    )}
                  </p>
                  <small>{t("No hace falta descomprimirlo.")}</small>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="import-summary">
                <span className="import-file-icon">
                  {preview.backup ? (
                    <FileArchive size={30} />
                  ) : (
                    <FileSpreadsheet size={30} />
                  )}
                </span>
                <div>
                  <strong>{preview.tree.title}</strong>
                  <p>
                    {preview.sourceCount} {t("personas ·")}{" "}
                    {preview.tree.partnerships.length} {t("uniones ·")}{" "}
                    {preview.tree.people.filter((p) => p.photo).length}{" "}
                    {t("fotografías")}
                  </p>
                </div>
                <CheckCircle2 size={24} />
              </div>
              {preview.placeholderCount > 0 && (
                <div className="import-notice">
                  <AlertCircle size={18} />
                  <p>
                    {preview.placeholderCount}{" "}
                    {preview.backup
                      ? t("fichas pendientes de completar.")
                      : t(
                          "personas mencionadas sin ficha. Se añadirán como pendientes para conservar las relaciones.",
                        )}
                  </p>
                </div>
              )}
              {preview.warnings.length > 0 && (
                <details className="import-warnings">
                  <summary>
                    {t("Ver")} {preview.warnings.length}{" "}
                    {t("observaciones de importación")}
                  </summary>
                  <ul>
                    {preview.warnings.map((warning, i) => (
                      <li key={i}>{warning}</li>
                    ))}
                  </ul>
                </details>
              )}
              <div className="form-section-title">
                {t("¿Cómo quieres incorporarlo?")}
              </div>
              <label
                className={`import-mode ${importMode === "replace" ? "checked" : ""}`}
              >
                <input
                  type="radio"
                  name="import-mode"
                  value="replace"
                  checked={importMode === "replace"}
                  onChange={() => setImportMode("replace")}
                />
                <span>
                  <strong>
                    {preview.backup
                      ? t("Restaurar este árbol")
                      : t("Sustituir el árbol actual")}
                  </strong>
                  <small>
                    {t(
                      "Se abrirá el árbol importado. El anterior seguirá en tu colección. Una copia del mismo árbol actualizará su entrada existente.",
                    )}
                  </small>
                </span>
              </label>
              <label
                className={`import-mode ${importMode === "merge" ? "checked" : ""}`}
              >
                <input
                  type="radio"
                  name="import-mode"
                  value="merge"
                  checked={importMode === "merge"}
                  onChange={() => setImportMode("merge")}
                />
                <span>
                  <strong>{t("Añadir al árbol actual")}</strong>
                  <small>
                    {t(
                      "Se conservarán las fichas existentes. Los IDs deben ser diferentes.",
                    )}
                  </small>
                </span>
              </label>
              <div className="modal-actions">
                <button
                  className="button secondary"
                  onClick={() => setPreview(null)}
                >
                  {t("Elegir otro archivo")}
                </button>
                <button
                  className="button primary"
                  disabled={!!busy}
                  onClick={async () => {
                    setBusy(t("Guardando importación…"));
                    try {
                      const incoming =
                        importMode === "merge"
                          ? addSelectionToTree(tree, preview.tree)
                          : preview.tree;
                      if (persistenceEnabled) await persist(tree);
                      if (commit(incoming)) {
                        setPersistenceEnabled(true);
                        setSelected(null);
                        setBranch(null);
                        setQuery("");
                        setFocusId(null);
                        setView("tree");
                        setPreview(null);
                        setShowImport(false);
                        notify(t("Árbol importado."), false, true);
                      }
                    } catch (error) {
                      notify((error as Error).message, true);
                    } finally {
                      setBusy("");
                    }
                  }}
                >
                  <Check size={17} />
                  {preview.backup && importMode === "replace"
                    ? t("Restaurar árbol")
                    : t("Importar árbol")}
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
      {treeModal && (
        <Modal
          title={treeModal === "new" ? t("Nuevo árbol") : t("Editar árbol")}
          subtitle={
            treeModal === "new"
              ? t("El árbol actual seguirá guardado en tu colección.")
              : undefined
          }
          onClose={() => setTreeModal(null)}
        >
          <form
            onSubmit={async (event) => {
              event.preventDefault();
              if (!titleDraft.trim() || busy) return;
              if (treeModal === "new") {
                setBusy(t("Guardando árbol actual…"));
                try {
                  await persist(tree);
                } catch (error) {
                  notify((error as Error).message, true);
                  setBusy("");
                  return;
                }
                setBusy("");
              }
              if (
                commit(
                  treeModal === "new"
                    ? {
                        ...emptyTree(titleDraft.trim()),
                        description: descriptionDraft,
                      }
                    : {
                        ...tree,
                        title: titleDraft.trim(),
                        description: descriptionDraft,
                      },
                )
              ) {
                if (treeModal === "new") {
                  setSelected(null);
                  setBranch(null);
                  setQuery("");
                  setFocusId(null);
                  setView("tree");
                }
                setTreeModal(null);
              }
            }}
          >
            <label className="field">
              {t("Nombre del árbol")}
              <input
                required
                maxLength={120}
                value={titleDraft}
                onChange={(event) => setTitleDraft(event.target.value)}
                autoFocus
              />
            </label>
            <label className="field">
              {t("Descripción (opcional)")}
              <textarea
                rows={3}
                maxLength={500}
                value={descriptionDraft}
                placeholder={t("Notas sobre este árbol")}
                onChange={(event) => setDescriptionDraft(event.target.value)}
              />
            </label>
            {treeModal === "new" && (
              <button
                type="button"
                className="button secondary full-width"
                disabled={!!busy}
                onClick={() => void doExport()}
              >
                <FileArchive size={17} />{" "}
                {t("Guardar antes una copia del árbol actual")}
              </button>
            )}
            <div className="modal-actions">
              <button
                type="button"
                className="button secondary"
                onClick={() => setTreeModal(null)}
              >
                {t("Cancelar")}
              </button>
              <button
                className="button primary"
                type="submit"
                disabled={!!busy}
              >
                {treeModal === "new" ? t("Crear árbol") : t("Guardar cambios")}
                <ArrowRight size={16} />
              </button>
            </div>
          </form>
        </Modal>
      )}
      {collectionMode && (
        <CollectionDialog
          tree={tree}
          selection={collectionMode === "selection" ? selectionTree : null}
          onPersist={persist}
          onDelete={removeTree}
          onClose={() => setCollectionMode(null)}
          onNew={() => {
            setCollectionMode(null);
            openTreeModal("new");
          }}
          onSaved={(message) => {
            setCollectionMode(null);
            notify(message);
          }}
          onOpen={(next) => {
            history.current = [];
            setHistoryCount(0);
            setSelected(null);
            setBranch(null);
            setFocusId(null);
            setQuery("");
            setView("tree");
            setTree(next);
            setCollectionMode(null);
          }}
        />
      )}
      {deletePerson && (
        <Modal
          title={t("Eliminar a {0}", [deletePerson.name || deletePerson.id])}
          subtitle={t(
            "También se quitarán sus enlaces de pareja y de parentesco. El resto de personas se conservará.",
          )}
          onClose={() => setDeletePerson(null)}
        >
          <p className="delete-note">
            {t(
              "Puedes recuperar la ficha y sus relaciones con Deshacer durante esta sesión.",
            )}
          </p>
          <div className="modal-actions">
            <button
              className="button secondary"
              onClick={() => setDeletePerson(null)}
            >
              {t("Conservar persona")}
            </button>
            <button
              className="button danger-button"
              onClick={() => {
                const id = deletePerson.id;
                if (
                  commit({
                    ...tree,
                    people: tree.people
                      .filter((p) => p.id !== id)
                      .map((p) => ({
                        ...p,
                        parents: p.parents.filter((parent) => parent !== id),
                      })),
                    partnerships: tree.partnerships.filter(
                      (r) => r.a !== id && r.b !== id,
                    ),
                  })
                ) {
                  setSelected(null);
                  setBranch(null);
                  setDeletePerson(null);
                  notify(
                    t("Persona eliminada. Puedes deshacer este cambio."),
                    false,
                    true,
                  );
                }
              }}
            >
              {t("Eliminar persona")}
            </button>
          </div>
        </Modal>
      )}
      {help && (
        <Modal title={t("Ayuda")} onClose={() => setHelp(false)}>
          <div className="help-steps">
            <div>
              <span>1</span>
              <section>
                <h3>{t("Explora el árbol")}</h3>
                <p>
                  {t(
                    "Arrastra el fondo para moverte, usa la rueda o pellizca para ampliar. Toca una persona para abrir su ficha.",
                  )}
                </p>
              </section>
            </div>
            <div>
              <span>2</span>
              <section>
                <h3>{t("Conecta a tu familia")}</h3>
                <p>
                  {t(
                    "Añade personas y vincula progenitores y parejas en la pestaña Familia. El árbol se organiza por generaciones.",
                  )}
                </p>
              </section>
            </div>
            <div>
              <span>3</span>
              <section>
                <h3>{t("Completa cada historia")}</h3>
                <p>
                  {t(
                    "Edita sus datos, añade una foto y guarda recuerdos. Los cambios válidos se guardan automáticamente en este dispositivo.",
                  )}
                </p>
              </section>
            </div>
            <div>
              <span>4</span>
              <section>
                <h3>{t("Llévala a otro dispositivo")}</h3>
                <p>
                  {t(
                    "Exporta una copia ZIP y ábrela desde Importar en el otro dispositivo. Incluye todas las fotografías y relaciones. Los dispositivos mantienen copias independientes.",
                  )}
                </p>
              </section>
            </div>
          </div>
          <button
            className="button primary full-width"
            onClick={() => setHelp(false)}
          >
            {t("Empezar a explorar")} <ArrowRight size={16} />
          </button>
        </Modal>
      )}
      {busy && !showImport && (
        <div className="busy-overlay" role="status">
          <LoaderCircle className="spin" size={22} />
          {busy}
        </div>
      )}
      {toast && (
        <div
          className={`toast ${toast.error ? "error" : ""}`}
          role={toast.error ? "alert" : "status"}
        >
          {toast.error ? <AlertCircle size={19} /> : <CheckCircle2 size={19} />}
          <span>{toast.message}</span>
          {historyCount > 0 && toast.undoable && !toast.error && (
            <button onClick={undo}>{t("Deshacer")}</button>
          )}
          <button aria-label={t("Cerrar aviso")} onClick={() => setToast(null)}>
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
function ArrowUpRightIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <path d="M4 12 12 4M4 4h8v8" />
    </svg>
  );
}
