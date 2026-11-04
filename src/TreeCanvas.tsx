import { t, useLanguage } from "./i18n";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ReactFlow,
  ReactFlowProvider,
  Handle,
  Position,
  Background,
  BackgroundVariant,
  BaseEdge,
  EdgeLabelRenderer,
  MiniMap,
  useReactFlow,
  useViewport,
  SelectionMode,
  type Node,
  type NodeProps,
  type EdgeProps,
} from "@xyflow/react";
import {
  Focus,
  Maximize2,
  Minus,
  Plus,
  GitBranch,
  Search,
  X,
  RotateCcw,
  Palette,
  MousePointer2,
} from "lucide-react";
import "@xyflow/react/dist/style.css";
import { buildLayout, type PersonNodeData } from "./layout";
import { routePath, type FamilyRoute, type MarriageRoute } from "./routing";
import {
  fullName,
  initials,
  lifeYears,
  relationLabel,
  type FamilyTree,
  type Partnership,
  type Person,
  type ViewMode,
} from "./model";
import { ScrollFrame, BranchLeaves, organicPath } from "./graphAppearance";
import { previewFamilyGroup, previewMarriage } from "./dragPreview";
import { tapFeedback } from "./haptics";

export function Avatar({
  person,
  size = "normal",
}: {
  person: Person;
  size?: "normal" | "large" | "small";
}) {
  let hash = 0;
  for (const c of person.id) hash = (hash * 31 + c.charCodeAt(0)) | 0;
  return (
    <span className={`avatar avatar-${size} tone-${Math.abs(hash) % 5}`}>
      {person.photo ? (
        <img src={person.photo} alt="" draggable={false} />
      ) : (
        <span>{initials(person)}</span>
      )}
    </span>
  );
}
function PersonNode({ data, selected }: NodeProps) {
  useLanguage();
  const { person, dimmed, viewMode } = data as PersonNodeData;
  return (
    <div
      className={`person-card ${selected ? "selected" : ""} ${dimmed ? "dimmed" : ""} ${person.placeholder ? "placeholder" : ""}`}
      aria-label={fullName(person)}
      title={fullName(person)}
    >
      {viewMode === "classic" && <ScrollFrame />}
      <Handle type="target" position={Position.Top} id="top" />
      <Handle type="source" position={Position.Bottom} id="bottom" />
      <Handle type="source" position={Position.Right} id="right" />
      <Handle type="target" position={Position.Left} id="left" />
      <Avatar person={person} />
      <div className="person-card-text">
        <strong>{person.name || t("Por completar")}</strong>
        <span>
          {[person.lastName1, person.lastName2].filter(Boolean).join(" ") ||
            (person.placeholder ? person.id : " ")}
        </span>
        <small>{lifeYears(person) || t("Fechas por añadir")}</small>
      </div>
      {selected && <span className="selection-dot" />}
    </div>
  );
}
function FamilyEdge({ id, data }: EdgeProps) {
  useLanguage();
  const route = data?.route as FamilyRoute;
  const classic = data?.viewMode === "classic";
  const path = classic ? organicPath(route.paths) : routePath(route.paths);
  const color = classic
    ? "#795732"
    : data?.viewMode === "minimal"
      ? "#667085"
      : route.color;
  return (
    <>
      <path
        d={path}
        fill="none"
        stroke={classic ? "#f5efdf" : "#f8f9f6"}
        strokeWidth={7}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <BaseEdge
        id={id}
        path={path}
        style={{
          stroke: color,
          strokeWidth: classic ? 4 : 1.9,
          strokeLinejoin: "round",
          strokeLinecap: "round",
        }}
      />
      {classic && (
        <>
          <path
            d={path}
            fill="none"
            stroke="#c7a370"
            strokeWidth={1.2}
            strokeLinecap="round"
          />
          <BranchLeaves route={route} />
        </>
      )}
      {route.dots.map((p, index) => (
        <circle key={index} cx={p.x} cy={p.y} r={2.5} fill={color} />
      ))}
      <EdgeLabelRenderer>
        <button
          className={`family-marker nodrag nopan ${data?.active ? "active" : ""}`}
          style={{
            transform: `translate(-50%, -50%) translate(${route.labelPosition.x}px,${route.labelPosition.y}px)`,
            color: route.color,
          }}
          onClick={data?.onFocus as () => void}
          title={data?.title as string}
          aria-label={t("Resaltar familia {0}", [data?.title])}
          aria-pressed={Boolean(data?.active)}
        >
          {route.label}
        </button>
      </EdgeLabelRenderer>
    </>
  );
}
function PartnershipEdge({ data, id }: EdgeProps) {
  useLanguage();
  const status = (data?.status ?? "partner") as Partnership["status"];
  const route = data?.route as MarriageRoute;
  const { x, y } = route.labelPosition;
  const classic = data?.viewMode === "classic";
  const path = classic
    ? organicPath([route.points])
    : routePath([route.points]);
  return (
    <>
      <path
        d={path}
        fill="none"
        stroke={classic ? "#f5efdf" : "#f8f9f6"}
        strokeWidth={7}
        strokeLinejoin="round"
      />
      <BaseEdge
        id={id}
        path={path}
        style={{
          stroke: classic ? "#a4824c" : "#b39a72",
          strokeWidth: classic ? 2.8 : 1.8,
          strokeDasharray: status === "divorced" ? "5 4" : undefined,
        }}
      />
      <EdgeLabelRenderer>
        <span
          title={relationLabel(status)}
          aria-label={relationLabel(status)}
          className="union-marker"
          style={{
            transform: `translate(-50%, -50%) translate(${x}px,${y}px)`,
          }}
        >
          {status === "married" ? (
            <svg width="22" height="16" viewBox="0 0 22 16">
              <circle cx="8" cy="8" r="5" />
              <circle cx="14" cy="8" r="5" />
            </svg>
          ) : status === "divorced" ? (
            "∕"
          ) : (
            "♡"
          )}
        </span>
      </EdgeLabelRenderer>
    </>
  );
}
const nodeTypes = { person: PersonNode };
const edgeTypes = { partnership: PartnershipEdge, family: FamilyEdge };
type CanvasProps = {
  tree: FamilyTree;
  selected: string | null;
  onSelect: (id: string) => void;
  matches: Set<string> | null;
  focusId: string | null;
  branch: Set<string> | null;
  onClearBranch: () => void;
  onAdd: () => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  onMove: (ids: Set<string>, delta: number) => void;
  onDeselect: () => void;
  onSaveSelection: (ids: Set<string>) => void;
  onResetLayout: () => void;
};
function Canvas(props: CanvasProps) {
  const [activeFamily, setActiveFamily] = useState<string | null>(null);
  const activeFamilyRef = useRef(activeFamily);
  activeFamilyRef.current = activeFamily;
  const [selection, setSelection] = useState<Set<string>>(new Set());
  const [selectMode, setSelectMode] = useState(false);
  const boxSelecting = useRef(false);
  useEffect(() => setSelectMode(false), [props.tree.id]);
  const [drag, setDrag] = useState<{
    originals: Map<string, { x: number; y: number }>;
    dx: number;
  } | null>(null);
  const suppressClickUntil = useRef(0);
  const completeLayout = useMemo(
    () =>
      buildLayout(
        props.branch
          ? {
              ...props.tree,
              people: props.tree.people
                .filter((p) => props.branch!.has(p.id))
                .map((p) => ({
                  ...p,
                  parents: p.parents.filter((id) => props.branch!.has(id)),
                })),
              partnerships: props.tree.partnerships.filter(
                (r) => props.branch!.has(r.a) && props.branch!.has(r.b),
              ),
            }
          : props.tree,
      ),
    [
      props.tree.people
        .map(
          (p) =>
            `${p.id}:${p.parents.join(",")}:${p.layoutOffset ?? ""}:${p.layoutPosition?.x ?? ""}:${p.layoutPosition?.y ?? ""}`,
        )
        .join("|"),
      JSON.stringify(props.tree.partnerships),
      props.branch,
    ],
  );
  const byId = new Map(props.tree.people.map((p) => [p.id, p]));
  const focusedFamily = completeLayout.families.find(
    (f) => f.id === activeFamily,
  );
  const focusedPeople = focusedFamily
    ? new Set([...focusedFamily.parents, ...focusedFamily.children])
    : null;
  const familyProjection = useRef<{
    familyId: string;
    treeId: string;
    full: Map<string, { x: number; y: number }>;
    compact: Map<string, { x: number; y: number }>;
  } | null>(null);
  const layout = useMemo(() => {
    if (!focusedPeople) {
      familyProjection.current = null;
      return completeLayout;
    }
    const familyTree: FamilyTree = {
      ...props.tree,
      people: props.tree.people
        .filter((p) => focusedPeople.has(p.id))
        .map((p) => ({
          ...p,
          parents: p.parents.filter((id) => focusedPeople.has(id)),
        })),
      partnerships: props.tree.partnerships.filter(
        (r) =>
          focusedFamily!.parents.includes(r.a) &&
          focusedFamily!.parents.includes(r.b),
      ),
    };
    const full = new Map(
      completeLayout.nodes.map((node) => [node.id, node.position]),
    );
    // A compact family is a temporary projection. Keep its own origin so dragging
    // produces the same delta in the full tree, without saving compact coordinates.
    if (
      !familyProjection.current ||
      familyProjection.current.familyId !== activeFamily ||
      familyProjection.current.treeId !== props.tree.id ||
      familyProjection.current.compact.size !== focusedPeople.size ||
      [...focusedPeople].some(
        (id) => !familyProjection.current!.compact.has(id),
      )
    ) {
      const compact = buildLayout({
        ...familyTree,
        people: [...familyTree.people]
          .sort((a, b) => full.get(a.id)!.x - full.get(b.id)!.x)
          .map((person) => {
            const { layoutPosition, layoutOffset, ...rest } = person;
            return rest;
          }),
      });
      familyProjection.current = {
        familyId: activeFamily!,
        treeId: props.tree.id,
        full,
        compact: new Map(compact.nodes.map((node) => [node.id, node.position])),
      };
    }
    const projection = familyProjection.current;
    const result = buildLayout({
      ...familyTree,
      people: familyTree.people.map((person) => ({
        ...person,
        layoutOffset: undefined,
        layoutPosition: {
          x:
            projection.compact.get(person.id)!.x +
            full.get(person.id)!.x -
            projection.full.get(person.id)!.x,
          y: projection.compact.get(person.id)!.y,
        },
      })),
    });
    for (const family of result.families) {
      const original = completeLayout.families.find((f) => f.id === family.id);
      if (original) {
        family.label = original.label;
        family.color = original.color;
      }
    }
    return result;
  }, [completeLayout, activeFamily]);
  const nodes = layout.nodes.map((node) =>
    node.type === "person"
      ? {
          ...node,
          selected:
            selection.has(node.id) ||
            (!selection.size && node.id === props.selected),
          position: drag?.originals.has(node.id)
            ? {
                x: drag.originals.get(node.id)!.x + drag.dx,
                y: drag.originals.get(node.id)!.y,
              }
            : node.position,
          hidden: props.branch ? !props.branch.has(node.id) : false,
          data: {
            person: byId.get(node.id),
            viewMode: props.viewMode,
            dimmed: Boolean(
              (props.matches && !props.matches.has(node.id)) ||
              (focusedPeople && !focusedPeople.has(node.id)),
            ),
          },
        }
      : node,
  );
  const edges = layout.edges.map((edge) => {
    if (edge.type === "family") {
      const original = edge.data!.route as FamilyRoute;
      const family = drag
        ? previewFamilyGroup(original, drag.originals, drag.dx, 208, 104)
        : original;
      return {
        ...edge,
        hidden: Boolean(focusedFamily && family.id !== focusedFamily.id),
        data: {
          ...edge.data,
          route: family,
          viewMode: props.viewMode,
          active: family.id === activeFamily,
          title: `${family.label}: ${family.parents.map((id) => fullName(byId.get(id)!)).join(t(" y "))}`,
          onFocus: () =>
            setActiveFamily((current) =>
              current === family.id ? null : family.id,
            ),
        },
      };
    }
    let marriage = edge.data!.route as MarriageRoute;
    if (drag) {
      if (drag.originals.has(edge.source))
        marriage = previewMarriage(marriage, true, drag.dx);
      if (drag.originals.has(edge.target))
        marriage = previewMarriage(marriage, false, drag.dx);
    }
    return {
      ...edge,
      data: {
        ...edge.data,
        viewMode: props.viewMode,
        route: marriage,
      },
      hidden: Boolean(
        focusedFamily &&
        !(edge.data!.people as string[]).every((id) =>
          focusedFamily.parents.includes(id),
        ),
      ),
    };
  });
  const { fitView, setCenter, zoomIn, zoomOut, getViewport, setViewport } =
    useReactFlow();
  const previousViewport = useRef<ReturnType<typeof getViewport> | null>(null);
  const { zoom } = useViewport();
  const [showMap, setShowMap] = useState(false);
  const structureKey =
    props.tree.people.map((p) => p.id + p.parents.join()).join() +
    props.tree.partnerships.map((p) => p.a + p.b).join();
  useEffect(() => {
    setSelection(new Set());
    setDrag(null);
  }, [structureKey, activeFamily, props.branch, props.tree.id]);
  const togglePerson = (id: string) => {
    setSelection((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const startDrag = (node: Node, selectedNodes?: Node[]) => {
    const ids = selectedNodes?.length
      ? new Set(selectedNodes.map((n) => n.id))
      : selection.has(node.id)
        ? selection
        : new Set([node.id]);
    setDrag({
      originals: new Map(
        layout.nodes
          .filter((n) => ids.has(n.id))
          .map((n) => [n.id, { ...n.position }]),
      ),
      dx: 0,
    });
  };
  const updateDrag = (node: Node) =>
    setDrag((current) => {
      const original = current?.originals.get(node.id);
      return current && original
        ? { ...current, dx: node.position.x - original.x }
        : current;
    });
  const stopDrag = (node: Node) => {
    const original = drag?.originals.get(node.id);
    if (original)
      props.onMove(
        new Set(drag!.originals.keys()),
        node.position.x - original.x,
      );
    setDrag(null);
    suppressClickUntil.current = Date.now() + 250;
  };
  useEffect(
    () => setActiveFamily(null),
    [structureKey, props.branch, props.tree.id],
  );
  useEffect(() => {
    if (props.selected && focusedPeople && !focusedPeople.has(props.selected))
      setActiveFamily(null);
  }, [props.selected]);
  useEffect(() => {
    if (!focusedFamily) {
      if (previousViewport.current) {
        void setViewport(previousViewport.current, { duration: 350 });
        previousViewport.current = null;
      }
      return;
    }
    previousViewport.current ??= getViewport();
    const timer = setTimeout(() => {
      void fitView({
        nodes: [...focusedFamily.parents, ...focusedFamily.children].map(
          (id) => ({ id }),
        ),
        padding: 0.25,
        maxZoom: 1.1,
        minZoom: window.innerWidth < 700 ? 0.7 : 0.35,
        duration: 400,
      });
    }, 100);
    return () => clearTimeout(timer);
  }, [activeFamily, fitView, getViewport, setViewport]);
  useEffect(() => {
    const timer = setTimeout(() => {
      if (activeFamilyRef.current) return;
      if (props.tree.people.length > 30 && !props.branch) {
        const first = layout.nodes.find(
          (node) => node.id === props.tree.people[0]?.id,
        );
        if (first) {
          void setCenter(first.position.x + 104, first.position.y + 52, {
            zoom: 0.85,
            duration: 400,
          });
          return;
        }
      }
      void fitView({
        padding: 0.15,
        duration: 400,
        minZoom: window.innerWidth < 700 ? 0.7 : 0.08,
        maxZoom: 1,
      });
    }, 100);
    return () => clearTimeout(timer);
  }, [structureKey, props.branch, props.tree.id, fitView, setCenter]);
  useEffect(() => {
    if (!props.focusId) return;
    setActiveFamily(null);
    const timer = setTimeout(() => {
      const node = completeLayout.nodes.find((n) => n.id === props.focusId);
      if (node)
        void setCenter(node.position.x + 104, node.position.y + 52, {
          zoom: 1,
          duration: 450,
        });
    }, 100);
    return () => clearTimeout(timer);
  }, [props.focusId, setCenter]);
  if (!props.tree.people.length)
    return (
      <div className="empty-tree">
        <span className="empty-illustration">
          <GitBranch size={58} />
        </span>
        <h2>{t("Añade la primera persona")}</h2>
        <p>{t("Puedes crear una ficha o importar un archivo.")}</p>
        <button className="button primary" onClick={props.onAdd}>
          <Plus size={18} /> {t("Añadir primera persona")}
        </button>
      </div>
    );
  return (
    <div
      className={`canvas-wrap theme-${props.viewMode} ${drag ? "is-dragging" : ""}`}
      onKeyDownCapture={(event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        const element = (event.target as HTMLElement).closest<HTMLElement>(
          ".react-flow__node-person",
        );
        const id = element?.dataset.id;
        if (!id) return;
        event.preventDefault();
        event.stopPropagation();
        props.onMove(
          selection.has(id) ? selection : new Set([id]),
          (event.key === "ArrowLeft" ? -1 : 1) * (event.shiftKey ? 64 : 16),
        );
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          setSelection(new Set());
          setSelectMode(false);
          props.onDeselect();
          return;
        }
        if (event.key !== "Enter" && event.key !== " ") return;
        const element = (event.target as HTMLElement).closest<HTMLElement>(
          ".react-flow__node-person",
        );
        const id = element?.dataset.id;
        if (id) {
          event.preventDefault();
          tapFeedback();
          if (selectMode || event.ctrlKey || event.metaKey) togglePerson(id);
          else props.onSelect(id);
        }
      }}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        nodesDraggable
        nodeDragThreshold={6}
        onNodesChange={(changes) => {
          const selections = changes.filter(
            (change) => change.type === "select",
          );
          if (selections.length && (!selectMode || boxSelecting.current))
            setSelection((current) => {
              const next = new Set(current);
              for (const change of selections) {
                if (change.selected) next.add(change.id);
                else next.delete(change.id);
              }
              return next;
            });
          for (const change of changes) {
            if (change.type !== "position" || !change.position) continue;
            if (change.dragging)
              setDrag((current) => {
                const original = current?.originals.get(change.id);
                return current && original
                  ? { ...current, dx: change.position!.x - original.x }
                  : current;
              });
          }
        }}
        onNodeDragStart={(_event, node) => startDrag(node)}
        onNodeDrag={(_event, node) => updateDrag(node)}
        onNodeDragStop={(_event, node) => stopDrag(node)}
        onSelectionDragStart={(_event, selectedNodes) => {
          if (selectedNodes[0]) startDrag(selectedNodes[0], selectedNodes);
        }}
        onSelectionDrag={(_event, selectedNodes) => {
          if (selectedNodes[0]) updateDrag(selectedNodes[0]);
        }}
        onSelectionDragStop={(_event, selectedNodes) => {
          if (selectedNodes[0]) stopDrag(selectedNodes[0]);
        }}
        onSelectionStart={() => {
          boxSelecting.current = true;
        }}
        onSelectionEnd={() => {
          boxSelecting.current = false;
        }}
        nodesConnectable={false}
        edgesFocusable={false}
        elementsSelectable
        fitView
        fitViewOptions={{
          padding: 0.15,
          minZoom: window.innerWidth < 700 ? 0.7 : 0.08,
          maxZoom: 1,
        }}
        minZoom={0.08}
        maxZoom={1.8}
        onNodeClick={(event, node) => {
          if (Date.now() < suppressClickUntil.current) return;
          tapFeedback();
          if (selectMode) {
            togglePerson(node.id);
            return;
          }
          if (event.ctrlKey || event.metaKey) {
            props.onDeselect();
            return;
          }
          if (event.shiftKey || (selection.size > 1 && selection.has(node.id)))
            return;
          if (node.type === "person") props.onSelect(node.id);
        }}
        onPaneClick={() => {
          setSelection(new Set());
          props.onDeselect();
        }}
        onNodeDoubleClick={(_, node) => {
          if (node.type === "person")
            void setCenter(node.position.x + 104, node.position.y + 52, {
              zoom: 1.2,
              duration: 350,
            });
        }}
        deleteKeyCode={null}
        selectionKeyCode="Shift"
        multiSelectionKeyCode={["Control", "Meta"]}
        selectionOnDrag={selectMode}
        selectionMode={SelectionMode.Partial}
        selectNodesOnDrag={!selectMode}
        panOnDrag={!selectMode}
        ariaLabelConfig={{
          "node.a11yDescription.default": t(
            "Pulsa Intro para editar. Usa Control y clic o Mayús y un recuadro para seleccionar varias personas.",
          ),
          "controls.zoomIn.ariaLabel": t("Acercar"),
          "controls.zoomOut.ariaLabel": t("Alejar"),
        }}
      >
        {props.viewMode === "modern" && (
          <Background
            variant={BackgroundVariant.Dots}
            gap={22}
            size={1}
            color="#d9dfd6"
          />
        )}
        {showMap && (
          <MiniMap
            pannable
            zoomable
            nodeColor={(n) =>
              selection.has(n.id) || n.id === props.selected
                ? "#234d3e"
                : "#bccbbe"
            }
            maskColor="#f7f8f5aa"
          />
        )}
      </ReactFlow>
      <div className="canvas-topline">
        <button
          className={`canvas-tag selection-toggle ${selectMode ? "active" : ""}`}
          aria-label={t("Seleccionar varias personas")}
          aria-pressed={selectMode}
          title={t(
            "Selecciona fichas con toques o un recuadro; arrastra la selección para moverla",
          )}
          onClick={() => {
            setSelectMode(!selectMode);
            props.onDeselect();
          }}
        >
          <MousePointer2 size={14} /> {t("Seleccionar")}
        </button>
        <label className="family-filter mode-filter">
          <Palette size={14} />
          <span className="sr-only">{t("Modo de visualización")}</span>
          <select
            value={props.viewMode}
            onChange={(event) =>
              props.onViewModeChange(event.target.value as ViewMode)
            }
          >
            <option value="modern">{t("Moderno")}</option>
            <option value="classic">{t("Clásico")}</option>
            <option value="minimal">{t("Minimalista")}</option>
          </select>
        </label>
        {completeLayout.families.length > 0 && (
          <label className="family-filter">
            <span className="sr-only">
              {t("Filtrar conexiones por familia")}
            </span>
            <select
              value={focusedFamily?.id ?? ""}
              onChange={(event) => setActiveFamily(event.target.value || null)}
            >
              <option value="">{t("Todas las conexiones")}</option>
              {completeLayout.families.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label} ·{" "}
                  {f.parents
                    .map((id) => fullName(byId.get(id)!))
                    .join(t(" y "))}
                </option>
              ))}
            </select>
          </label>
        )}
        {props.branch && (
          <button className="canvas-tag" onClick={props.onClearBranch}>
            <X size={14} /> {t("Ver todo el árbol")}
          </button>
        )}
        {props.tree.people.some(
          (p) => p.layoutOffset !== undefined || p.layoutPosition !== undefined,
        ) && (
          <button
            className="canvas-tag"
            onClick={() => {
              props.onResetLayout();
              setTimeout(
                () =>
                  void fitView({ padding: 0.15, maxZoom: 1, duration: 300 }),
                100,
              );
            }}
            title={t("Restablecer distribución del árbol")}
            aria-label={t("Restablecer distribución del árbol")}
          >
            <RotateCcw size={14} />
            {t("Restablecer")}
          </button>
        )}
      </div>
      {selection.size > 0 && (
        <div className="selection-toolbar" role="status" aria-live="polite">
          <span>
            {selection.size}{" "}
            {selection.size === 1
              ? t("persona seleccionada")
              : t("personas seleccionadas")}
          </span>
          {selection.size === 1 && (
            <button
              className="text-button"
              onClick={() => props.onSelect([...selection][0])}
            >
              {t("Editar ficha")}
            </button>
          )}
          <button
            className="text-button selection-save"
            onClick={() => props.onSaveSelection(new Set(selection))}
          >
            {t("Guardar selección")}
          </button>
          <button
            className="icon-button"
            aria-label={t("Limpiar selección")}
            onClick={() => {
              setSelection(new Set());
              props.onDeselect();
            }}
          >
            <X size={16} />
          </button>
        </div>
      )}
      <div className="canvas-legend">
        <span>
          <i className="legend-line family-colors" />{" "}
          {t("F1, F2… Padres e hijos")}
        </span>
        <span>
          <i className="legend-line partner" /> {t("Pareja / matrimonio")}
        </span>
      </div>
      <div className="canvas-controls">
        <button
          title={t("Alejar")}
          aria-label={t("Alejar")}
          onClick={() => void zoomOut({ duration: 200 })}
        >
          <Minus size={17} />
        </button>
        <span>{Math.round(zoom * 100)}%</span>
        <button
          title={t("Acercar")}
          aria-label={t("Acercar")}
          onClick={() => void zoomIn({ duration: 200 })}
        >
          <Plus size={17} />
        </button>
        <i />
        <button
          title={t("Ajustar árbol a la pantalla")}
          aria-label={t("Ajustar árbol a la pantalla")}
          onClick={() =>
            void fitView({ padding: 0.15, duration: 400, maxZoom: 1.1 })
          }
        >
          <Maximize2 size={17} />
        </button>
        <button
          title={t("Mostrar minimapa")}
          aria-label={t("Mostrar minimapa")}
          aria-pressed={showMap}
          onClick={() => setShowMap(!showMap)}
        >
          <Focus size={17} />
        </button>
      </div>
      <span className="canvas-hint">
        {drag
          ? t("Mueve el grupo sin cambiar sus generaciones")
          : selectMode
            ? t("Toca las fichas y arrástralas juntas")
            : t(
                "Ctrl + clic para agrupar · Mayús + arrastrar para seleccionar",
              )}
      </span>
    </div>
  );
}
export default function TreeCanvas(props: CanvasProps) {
  return (
    <ReactFlowProvider>
      <Canvas {...props} />
    </ReactFlowProvider>
  );
}
