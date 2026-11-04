import { t } from "./i18n";
import { useRef, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  Camera,
  Check,
  ChevronRight,
  Heart,
  Link2,
  Plus,
  Trash2,
  User,
  Users,
  X,
} from "lucide-react";
import {
  fullName,
  personDateError,
  relationLabel,
  uid,
  type FamilyTree,
  type Partnership,
  type Person,
} from "./model";
import { Avatar } from "./TreeCanvas";
import { DateFields } from "./components";
import { readPhoto } from "./photos";

type Props = {
  person: Person;
  tree: FamilyTree;
  onChange: (person: Person) => void;
  onTreeChange: (tree: FamilyTree) => void;
  onClose: () => void;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onBranch: () => void;
  onDelete: () => void;
  onError: (message: string) => void;
};
export default function PersonEditor({
  person: p,
  tree,
  onChange,
  onTreeChange,
  onClose,
  onSelect,
  onAdd,
  onBranch,
  onDelete,
  onError,
}: Props) {
  const [tab, setTab] = useState("person");
  const [partner, setPartner] = useState("");
  const [status, setStatus] = useState<Partnership["status"]>("married");
  const [uploading, setUploading] = useState(false);
  const photoInput = useRef<HTMLInputElement>(null);
  const update = (fields: Partial<Person>) =>
    onChange({ ...p, ...fields, placeholder: !(fields.name ?? p.name).trim() });
  const field = (
    key:
      | "name"
      | "lastName1"
      | "lastName2"
      | "nickname"
      | "birthPlace"
      | "birthCountry"
      | "profession"
      | "studies1"
      | "studies2",
    label: string,
    placeholder = "",
  ) => (
    <label className="field">
      {label}
      <input
        value={p[key]}
        placeholder={placeholder}
        onChange={(event) => update({ [key]: event.target.value })}
      />
    </label>
  );
  const partnerships = tree.partnerships.filter(
    (r) => r.a === p.id || r.b === p.id,
  );
  const children = tree.people.filter((child) => child.parents.includes(p.id));
  const updatePartnership = (relationship: Partnership) =>
    onTreeChange({
      ...tree,
      partnerships: tree.partnerships.map((r) =>
        r.id === relationship.id ? relationship : r,
      ),
    });
  return (
    <aside className="person-editor" aria-label={t("Ficha de persona")}>
      <div className="editor-top">
        <span>{t("FICHA PERSONAL")}</span>
        <button
          className="icon-button"
          onClick={onClose}
          aria-label={t("Cerrar ficha")}
        >
          <X size={20} />
        </button>
      </div>
      <div className="editor-identity">
        <button
          className="photo-button"
          onClick={() => photoInput.current?.click()}
          disabled={uploading}
          aria-label={t("Cambiar fotografía")}
        >
          <Avatar person={p} size="large" />
          <span className="camera-badge">
            <Camera size={13} />
          </span>
        </button>
        <input
          ref={photoInput}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          hidden
          onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            setUploading(true);
            try {
              const photo = await readPhoto(file);
              update({ photo });
            } catch (error) {
              onError((error as Error).message);
            } finally {
              setUploading(false);
            }
          }}
        />
        <h2>{fullName(p)}</h2>
        <span className="editor-id">
          {p.nickname ? `«${p.nickname}» · ` : ""}
          {p.id}
        </span>
        {p.photo && (
          <button
            className="text-button subtle"
            onClick={() => update({ photo: undefined })}
          >
            {t("Quitar fotografía")}
          </button>
        )}
        <button className="branch-link" onClick={onBranch}>
          {t("Explorar su rama")} <ArrowUpRight size={14} />
        </button>
      </div>
      <div
        className="editor-tabs"
        role="tablist"
        aria-label={t("Información de la persona")}
      >
        {[
          ["person", User, t("Datos")],
          ["family", Users, t("Familia")],
          ["stories", BookOpen, t("Historia")],
        ].map(([value, Icon, title]) => {
          const TabIcon = Icon as typeof User;
          return (
            <button
              key={String(value)}
              role="tab"
              aria-selected={tab === value}
              onClick={() => setTab(String(value))}
              className={tab === value ? "active" : ""}
            >
              <TabIcon size={15} />
              {String(title)}
            </button>
          );
        })}
      </div>
      <div className="editor-content" role="tabpanel">
        {tab === "person" && (
          <>
            <div className="form-section-title">{t("Su nombre")}</div>
            {field("name", t("Nombre"), t("Nombre de pila"))}
            <div className="form-grid">
              {field("lastName1", t("Primer apellido"))}
              {field("lastName2", t("Segundo apellido"))}
            </div>
            <div className="form-grid">
              {field("nickname", t("Apodo"))}
              <label className="field">
                {t("Género")}
                <select
                  value={p.gender}
                  onChange={(event) => update({ gender: event.target.value })}
                >
                  <option value="">{t("Sin especificar")}</option>
                  <option value="F">{t("Mujer")}</option>
                  <option value="M">{t("Hombre")}</option>
                  <option value="X">{t("Otro")}</option>
                  {p.gender && !["F", "M", "X"].includes(p.gender) && (
                    <option value={p.gender}>{p.gender}</option>
                  )}
                </select>
              </label>
            </div>
            <div className="form-section-title">{t("Fechas y lugares")}</div>
            <DateFields
              label={t("Nacimiento")}
              value={p.birth}
              onChange={(birth) => update({ birth })}
              validate={(birth) => personDateError({ ...p, birth })}
            />
            <DateFields
              label={t("Defunción")}
              value={p.death}
              onChange={(death) => update({ death })}
              validate={(death) => personDateError({ ...p, death })}
            />
            <p className="field-help">
              {t("Puedes indicar solo el año si no conoces la fecha completa.")}
            </p>
            {field(
              "birthPlace",
              t("Lugar de nacimiento"),
              t("Ciudad o localidad"),
            )}
            {field("birthCountry", t("País de nacimiento"))}
            <div className="form-section-title">{t("Vida y formación")}</div>
            {field("profession", t("Profesión"))}
            {field("studies1", t("Estudios"))}
            {field("studies2", t("Otros estudios"))}
          </>
        )}
        {tab === "family" && (
          <>
            <div className="section-title-row">
              <h3>{t("Progenitores")}</h3>
              <span>
                {p.parents.length} {t("de 2")}
              </span>
            </div>
            {[0, 1].map((index) => (
              <label className="field" key={index}>
                {t("Progenitor")} {index + 1}
                <select
                  aria-label={t("Progenitor {0}", [index + 1])}
                  value={p.parents[index] ?? ""}
                  onChange={(event) => {
                    const parents = [...p.parents];
                    if (event.target.value) parents[index] = event.target.value;
                    else parents.splice(index, 1);
                    update({ parents: parents.filter(Boolean) });
                  }}
                >
                  <option value="">{t("Sin identificar")}</option>
                  {tree.people
                    .filter(
                      (person) =>
                        person.id !== p.id &&
                        (person.id === p.parents[index] ||
                          !p.parents.includes(person.id)),
                    )
                    .map((person) => (
                      <option value={person.id} key={person.id}>
                        {fullName(person)} · {person.id}
                      </option>
                    ))}
                </select>
              </label>
            ))}
            <div className="section-title-row">
              <h3>{t("Parejas y matrimonios")}</h3>
              <Heart size={16} />
            </div>
            {partnerships.map((r) => {
              const other = tree.people.find(
                (person) => person.id === (r.a === p.id ? r.b : r.a),
              )!;
              return (
                <div className="relationship-card" key={r.id}>
                  <button
                    className="relative-row"
                    onClick={() => onSelect(other.id)}
                  >
                    <Avatar person={other} size="small" />
                    <span>
                      <strong>{fullName(other)}</strong>
                      <small>{relationLabel(r.status)}</small>
                    </span>
                    <ChevronRight size={15} />
                  </button>
                  <label className="field">
                    {t("Relación")}
                    <select
                      value={r.status}
                      onChange={(event) =>
                        updatePartnership({
                          ...r,
                          status: event.target.value as Partnership["status"],
                        })
                      }
                    >
                      <option value="married">{t("Matrimonio")}</option>
                      <option value="partner">{t("Pareja")}</option>
                      <option value="divorced">{t("Separación")}</option>
                    </select>
                  </label>
                  <DateFields
                    label={t("Fecha de la unión")}
                    value={r.date}
                    onChange={(date) => updatePartnership({ ...r, date })}
                  />
                  <label className="field">
                    {t("Notas de la relación")}
                    <textarea
                      rows={2}
                      value={r.notes}
                      onChange={(event) =>
                        updatePartnership({ ...r, notes: event.target.value })
                      }
                    />
                  </label>
                  <button
                    className="text-button danger"
                    onClick={() =>
                      onTreeChange({
                        ...tree,
                        partnerships: tree.partnerships.filter(
                          (pair) => pair.id !== r.id,
                        ),
                      })
                    }
                  >
                    {t("Desvincular pareja")}
                  </button>
                </div>
              );
            })}
            <div className="add-relationship">
              <label className="field">
                {t("Vincular una persona existente")}
                <select
                  value={partner}
                  onChange={(event) => setPartner(event.target.value)}
                >
                  <option value="">{t("Seleccionar persona…")}</option>
                  {tree.people
                    .filter(
                      (person) =>
                        person.id !== p.id &&
                        !partnerships.some(
                          (r) => r.a === person.id || r.b === person.id,
                        ),
                    )
                    .map((person) => (
                      <option key={person.id} value={person.id}>
                        {fullName(person)} · {person.id}
                      </option>
                    ))}
                </select>
              </label>
              <div className="inline-actions">
                <select
                  value={status}
                  aria-label={t("Tipo de nueva relación")}
                  onChange={(event) =>
                    setStatus(event.target.value as Partnership["status"])
                  }
                >
                  <option value="married">{t("Matrimonio")}</option>
                  <option value="partner">{t("Pareja")}</option>
                  <option value="divorced">{t("Separación")}</option>
                </select>
                <button
                  className="button secondary small"
                  disabled={!partner}
                  onClick={() => {
                    onTreeChange({
                      ...tree,
                      partnerships: [
                        ...tree.partnerships,
                        {
                          id: uid(),
                          a: p.id,
                          b: partner,
                          status,
                          date: {},
                          notes: "",
                        },
                      ],
                    });
                    setPartner("");
                  }}
                >
                  <Link2 size={14} />
                  {t("Vincular")}
                </button>
              </div>
            </div>
            <div className="section-title-row">
              <h3>{t("Hijos e hijas")}</h3>
              <span>{children.length}</span>
            </div>
            {children.map((child) => (
              <button
                className="relative-row"
                key={child.id}
                onClick={() => onSelect(child.id)}
              >
                <Avatar person={child} size="small" />
                <span>
                  <strong>{fullName(child)}</strong>
                  <small>{child.birth.year || t("Fecha por añadir")}</small>
                </span>
                <ChevronRight size={15} />
              </button>
            ))}
            {!children.length && (
              <p className="field-help">
                {t("Todavía no hay descendientes registrados.")}
              </p>
            )}
            <button className="button secondary full-width" onClick={onAdd}>
              <Plus size={16} /> {t("Añadir un familiar")}
            </button>
          </>
        )}
        {tab === "stories" && (
          <>
            <label className="field">
              {t("Historia y recuerdos")}
              <textarea
                rows={12}
                placeholder={t("Anécdotas, lugares, recuerdos…")}
                value={p.stories}
                onChange={(event) => update({ stories: event.target.value })}
              />
            </label>
            {(Object.keys(p.extras).length > 0 ||
              p.generationHint !== undefined) && (
              <>
                <div className="form-section-title">
                  {t("Datos adicionales del archivo")}
                </div>
                {p.generationHint !== undefined && (
                  <label className="field">
                    {t("Generación en el archivo")}
                    <input
                      type="number"
                      value={p.generationHint}
                      onChange={(event) =>
                        update({
                          generationHint:
                            event.target.value === ""
                              ? undefined
                              : Number(event.target.value),
                        })
                      }
                    />
                    <small>
                      {t(
                        "El árbol calcula las generaciones a partir del parentesco.",
                      )}
                    </small>
                  </label>
                )}
                {Object.entries(p.extras).map(([key, value]) => (
                  <label className="field" key={key}>
                    {key}
                    <textarea
                      rows={2}
                      value={value}
                      onChange={(event) =>
                        update({
                          extras: { ...p.extras, [key]: event.target.value },
                        })
                      }
                    />
                  </label>
                ))}
              </>
            )}
          </>
        )}
      </div>
      <div className="editor-footer">
        <span>
          <Check size={14} /> {t("Edición con guardado automático")}
        </span>
        <button
          className="icon-button danger"
          onClick={onDelete}
          title={t("Eliminar persona")}
          aria-label={t("Eliminar persona")}
        >
          <Trash2 size={16} />
        </button>
      </div>
    </aside>
  );
}
