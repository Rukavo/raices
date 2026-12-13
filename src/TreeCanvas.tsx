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
  LayoutGrid,
} from "lucide-react";
import "@xyflow/react/dist/style.css";
import {
  buildLayout,
  CARD_WIDTH,
  CARD_HEIGHT,
  type PersonNodeData,
} from "./layout";
import { automaticPosition, orientationOf, positionField } from "./layoutAxes";
import { routePath, type FamilyRoute, type MarriageRoute } from "./routing";
import {
  fullName,
  initials,
  lifeYears,
  relationLabel,
  viewModes,
  type FamilyTree,
  type Partnership,
  type Person,
  type ViewMode,
  type TreeOrientation,
} from "./model";
import {
  CardOrnament,
  BranchLeaves,
  classicBranch,
  familyColor,
  organicPath,
} from "./graphAppearance";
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
  const name = person.name || t("Por completar");
  const surnames =
    [person.lastName1, person.lastName2].filter(Boolean).join(" ") ||
    (person.placeholder ? person.id : " ");
  return (
    <div
      className={`person-card ${selected ? "selected" : ""} ${dimmed ? "dimmed" : ""} ${person.placeholder ? "placeholder" : ""}`}
      aria-label={fullName(person)}
      title={fullName(person)}
    >
      <Handle type="target" position={Position.Top} id="top" />
      <Handle type="source" position={Position.Bottom} id="bottom" />
      <Handle type="source" position={Position.Right} id="right" />
      <Handle type="target" position={Position.Left} id="left" />
      <Avatar person={person} />
      <CardOrnament mode={viewMode} />
      <div
        className={`person-card-text ${name.length > 10 || surnames.length > 15 ? "long-name" : ""}`}
      >
        <strong>{name}</strong>
        <span>{surnames}</span>
        <small>{lifeYears(person) || t("Fechas por añadir")}</small>
      </div>
      {selected && <span className="selection-dot" />}
    </div>
  );
}
function FamilyEdge({ id, data }: EdgeProps) {
  useLanguage();
  const route = data?.route as FamilyRoute;
  const mode = data?.viewMode as ViewMode;
  const classic = mode === "classic";
  const parchment = mode === "parchment";
  const night = mode === "constellation";
  const branch = classic || parchment ? classicBranch(route) : null;
  const path = branch?.path ?? routePath(route.paths);
  const color = familyColor(mode, route.colorIndex);
  const marker =
    (branch || night) && route.dots.length
      ? route.dots[0]
      : route.labelPosition;
  return (
    <>
      <path
        d={path}
        fill="none"
        stroke="var(--tree-ground, #f8f9f6)"
        strokeWidth={7}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <BaseEdge
        id={id}
        path={path}
        style={{
          stroke: color,
          strokeWidth: classic ? 2.7 : parchment ? 2.2 : 1.9,
          strokeLinejoin: "round",
          strokeLinecap: "round",
        }}
      />
      {classic && branch && <BranchLeaves sprigs={branch.sprigs} />}
      {route.dots.map((p, index) =>
        night ? (
          <path
            key={index}
            transform={`translate(${p.x},${p.y})`}
            d="M0-7Q.9-.9 7 0Q.9.9 0 7Q-.9.9-7 0Q-.9-.9 0-7Z"
            fill="#fff"
            stroke={color}
            strokeWidth={1.4}
          />
        ) : parchment ? (
          <path
            key={index}
            d="M0 -4.5 4.5 0 0 4.5 -4.5 0Z"
            transform={`translate(${p.x},${p.y})`}
            stroke={color}
            strokeWidth={1.6}
            fill="#f3d9a1"
          />
        ) : (
          <circle
            key={index}
            cx={p.x}
            cy={p.y}
            r={classic ? 3.4 : 2.5}
            fill={color}
          />
        ),
      )}
      <EdgeLabelRenderer>
        <button
          className={`family-marker nodrag nopan ${data?.active ? "active" : ""}`}
          style={{
            transform: `translate(-50%, -50%) translate(${marker.x}px,${marker.y}px)`,
            color:
              mode === "minimal"
                ? familyColor("modern", route.colorIndex)
                : color,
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
  const curved = data?.viewMode === "classic" || data?.viewMode === "parchment";
  const path = curved ? organicPath([route.points]) : routePath([route.points]);
  return (
    <>
      <path
        d={path}
        fill="none"
        stroke="var(--tree-ground, #f8f9f6)"
        strokeWidth={7}
        strokeLinejoin="round"
      />
      <BaseEdge
        id={id}
        path={path}
        style={{
          stroke: "var(--tree-union, #b39a72)",
          strokeWidth: curved ? 2.2 : 1.8,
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

// The toolbar wraps on phones and in a narrow editor. Fit only the camera,
// leaving both sets of saved person coordinates untouched.
function canvasFit(
  toolbar: HTMLDivElement | null,
  nodes: Node[],
  orientation: TreeOrientation,
) {
  const canvas = toolbar?.parentElement;
  const controls = canvas?.querySelector<HTMLElement>(".canvas-controls");
  if (!toolbar || !canvas || !controls) return { padding: 0.15, minZoom: 0.08 };
  const height = canvas.clientHeight;
  const top = Math.min(
    toolbar.offsetTop + toolbar.offsetHeight + 13,
    height * 0.3,
  );
  const bottom = Math.min(height - controls.offsetTop + 12, height * 0.25);
  let minZoom = 0.08;
  if (orientation === "vertical" && window.innerWidth < 700 && nodes.length) {
    const ys = nodes.map((node) => node.position.y);
    const span = Math.max(...ys) - Math.min(...ys) + CARD_HEIGHT;
    minZoom = Math.min(0.7, Math.max(0.45, (height - top - bottom) / span));
  }
  return {
    padding: { x: 0.12, top: `${top}px`, bottom: `${bottom}px` } as const,
    minZoom,
  };
}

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
  onOrientationChange: (orientation: TreeOrientation) => void;
  onMove: (ids: Set<string>, delta: number) => void;
  onDeselect: () => void;
  onSaveSelection: (ids: Set<string>) => void;
  onResetLayout: () => void;
};
function Canvas(props: CanvasProps) {
  const toolbarRef = useRef<HTMLDivElement>(null);
  const orientation = orientationOf(props.tree);
  const positionKey = positionField(orientation);
  const movementAxis = orientation === "horizontal" ? "y" : "x";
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
            `${p.id}:${p.parents.join(",")}:${orientation === "vertical" ? (p.layoutOffset ?? "") : ""}:${p[positionKey]?.x ?? ""}:${p[positionKey]?.y ?? ""}`,
        )
        .join("|"),
      JSON.stringify(props.tree.partnerships),
      props.branch,
      orientation,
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
    orientation: TreeOrientation;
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
      familyProjection.current.orientation !== orientation ||
      familyProjection.current.compact.size !== focusedPeople.size ||
      [...focusedPeople].some(
        (id) => !familyProjection.current!.compact.has(id),
      )
    ) {
      const compact = buildLayout({
        ...familyTree,
        people: [...familyTree.people]
          .sort(
            (a, b) =>
              full.get(a.id)![movementAxis] - full.get(b.id)![movementAxis],
          )
          .map((person) => automaticPosition(person, orientation)),
      });
      familyProjection.current = {
        familyId: activeFamily!,
        treeId: props.tree.id,
        orientation,
        full,
        compact: new Map(compact.nodes.map((node) => [node.id, node.position])),
      };
    }
    const projection = familyProjection.current;
    const result = buildLayout({
      ...familyTree,
      people: familyTree.people.map((person) => {
        const compact = projection.compact.get(person.id)!;
        const delta =
          full.get(person.id)![movementAxis] -
          projection.full.get(person.id)![movementAxis];
        return {
          ...automaticPosition(person, orientation),
          [positionKey]: {
            ...compact,
            [movementAxis]: compact[movementAxis] + delta,
          },
        };
      }),
    });
    for (const family of result.families) {
      const original = completeLayout.families.find((f) => f.id === family.id);
      if (original) {
        family.label = original.label;
        family.colorIndex = original.colorIndex;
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
                ...drag.originals.get(node.id)!,
                [movementAxis]:
                  drag.originals.get(node.id)![movementAxis] + drag.dx,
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
        ? previewFamilyGroup(
            original,
            drag.originals,
            drag.dx,
            CARD_WIDTH,
            CARD_HEIGHT,
            orientation,
          )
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
        marriage = previewMarriage(marriage, true, drag.dx, orientation);
      if (drag.originals.has(edge.target))
        marriage = previewMarriage(marriage, false, drag.dx, orientation);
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
  const {
    fitView,
    setCenter,
    zoomIn,
    zoomOut,
    getViewport,
    setViewport,
    viewportInitialized,
  } = useReactFlow();
  const fittedOnce = useRef(false);
  const previousViewport = useRef<ReturnType<typeof getViewport> | null>(null);
  const { zoom } = useViewport();
  const [showMap, setShowMap] = useState(false);
  const structureKey =
    props.tree.people.map((p) => p.id + p.parents.join()).join() +
    props.tree.partnerships.map((p) => p.a + p.b).join();
  useEffect(() => {
    setSelection(new Set());
    setDrag(null);
  }, [structureKey, activeFamily, props.branch, props.tree.id, orientation]);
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
        ? {
            ...current,
            dx: node.position[movementAxis] - original[movementAxis],
          }
        : current;
    });
  const stopDrag = (node: Node) => {
    const original = drag?.originals.get(node.id);
    if (original)
      props.onMove(
        new Set(drag!.originals.keys()),
        node.position[movementAxis] - original[movementAxis],
      );
    setDrag(null);
    suppressClickUntil.current = Date.now() + 250;
  };
  useEffect(
    () => setActiveFamily(null),
    [structureKey, props.branch, props.tree.id, orientation],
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
        padding: canvasFit(toolbarRef.current, layout.nodes, orientation)
          .padding,
        maxZoom: 1.1,
        minZoom: window.innerWidth < 700 ? 0.7 : 0.35,
        duration: 400,
      });
    }, 100);
    return () => clearTimeout(timer);
  }, [activeFamily, fitView, getViewport, setViewport]);
  useEffect(() => {
    if (!viewportInitialized || !layout.nodes.length) return;
    const firstFit = !fittedOnce.current;
    const timer = setTimeout(
      () => {
        if (activeFamilyRef.current) return;
        fittedOnce.current = true;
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
          ...canvasFit(toolbarRef.current, layout.nodes, orientation),
          duration: firstFit ? 0 : 400,
          maxZoom: 1,
        });
      },
      firstFit ? 0 : 100,
    );
    return () => clearTimeout(timer);
  }, [
    structureKey,
    props.branch,
    props.tree.id,
    orientation,
    viewportInitialized,
    fitView,
    setCenter,
  ]);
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
  const styleLabels: Record<ViewMode, string> = {
    modern: t("Moderno"),
    classic: t("Clásico"),
    parchment: t("Pergamino"),
    constellation: t("Constelación"),
    minimal: t("Minimalista"),
  };
  const orientationControl = (
    <label className="family-filter orientation-filter">
      <LayoutGrid size={14} aria-hidden="true" />
      <span className="sr-only">{t("Orientación del árbol")}</span>
      <select
        value={orientation}
        onChange={(event) =>
          props.onOrientationChange(event.target.value as TreeOrientation)
        }
      >
        <option value="vertical">{t("Vertical")}</option>
        <option value="horizontal">{t("Horizontal")}</option>
      </select>
    </label>
  );
  if (!props.tree.people.length)
    return (
      <div className="empty-tree">
        <div className="canvas-topline">{orientationControl}</div>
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
      className={`canvas-wrap theme-${props.viewMode} ${["classic", "parchment", "constellation"].includes(props.viewMode) ? "illustrated-tree" : ""} ${zoom < 0.65 ? "zoomed-out" : ""} ${drag ? "is-dragging" : ""}`}
      onKeyDownCapture={(event) => {
        const [backward, forward] =
          orientation === "horizontal"
            ? ["ArrowUp", "ArrowDown"]
            : ["ArrowLeft", "ArrowRight"];
        if (
          !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(
            event.key,
          )
        )
          return;
        const element = (event.target as HTMLElement).closest<HTMLElement>(
          ".react-flow__node-person",
        );
        const id = element?.dataset.id;
        if (!id) return;
        event.preventDefault();
        event.stopPropagation();
        if (event.key !== backward && event.key !== forward) return;
        props.onMove(
          selection.has(id) ? selection : new Set([id]),
          (event.key === backward ? -1 : 1) * (event.shiftKey ? 64 : 16),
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
                  ? {
                      ...current,
                      dx:
                        change.position![movementAxis] - original[movementAxis],
                    }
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
                ? "var(--map-active, #234d3e)"
                : "var(--map-person, #bccbbe)"
            }
            maskColor="var(--map-mask, #f7f8f5aa)"
          />
        )}
      </ReactFlow>
      <div className="canvas-topline" ref={toolbarRef}>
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
        {orientationControl}
        <label className="family-filter mode-filter">
          <Palette size={14} aria-hidden="true" />
          <span className="sr-only">{t("Modo de visualización")}</span>
          <select
            value={props.viewMode}
            onChange={(event) =>
              props.onViewModeChange(event.target.value as ViewMode)
            }
          >
            {viewModes.map((mode) => (
              <option key={mode} value={mode}>
                {styleLabels[mode]}
              </option>
            ))}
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
          (p) =>
            p[positionKey] !== undefined ||
            (orientation === "vertical" && p.layoutOffset !== undefined),
        ) && (
          <button
            className="canvas-tag"
            onClick={() => {
              props.onResetLayout();
              setTimeout(
                () =>
                  void fitView({
                    padding: canvasFit(
                      toolbarRef.current,
                      layout.nodes,
                      orientation,
                    ).padding,
                    maxZoom: 1,
                    duration: 300,
                  }),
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
            void fitView({
              padding: canvasFit(toolbarRef.current, layout.nodes, orientation)
                .padding,
              duration: 400,
              maxZoom: 1.1,
            })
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
