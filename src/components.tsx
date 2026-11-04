import { t } from "./i18n";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { dateError, type FamilyDate } from "./model";

export function Modal({
  title,
  subtitle,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timer = setTimeout(
      () =>
        ref.current
          ?.querySelector<HTMLElement>(
            'input,button,select,textarea,[tabindex="0"]',
          )
          ?.focus(),
      20,
    );
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close.current();
      if (event.key === "Tab") {
        const elements = Array.from(
          ref.current?.querySelectorAll<HTMLElement>(
            'input:not([disabled]),button:not([disabled]),select,textarea,[tabindex="0"]',
          ) ?? [],
        );
        const first = elements[0],
          last = elements[elements.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", keydown);
    return () => {
      clearTimeout(timer);
      document.body.style.overflow = oldOverflow;
      document.removeEventListener("keydown", keydown);
      previous?.focus();
    };
  }, []);
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={`modal ${wide ? "wide" : ""}`}
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
      >
        <div className="modal-heading">
          <div>
            <h2 id={id}>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button
            className="icon-button"
            onClick={onClose}
            aria-label={t("Cerrar ventana")}
          >
            <X size={21} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
export function DateFields({
  label,
  value,
  onChange,
  validate,
}: {
  label: string;
  value: FamilyDate;
  onChange: (d: FamilyDate) => void;
  validate?: (d: FamilyDate) => string | null;
}) {
  const [draft, setDraft] = useState({
    day: String(value.day ?? ""),
    month: String(value.month ?? ""),
    year: String(value.year ?? ""),
  });
  const [error, setError] = useState("");
  useEffect(() => {
    setDraft({
      day: String(value.day ?? ""),
      month: String(value.month ?? ""),
      year: String(value.year ?? ""),
    });
  }, [value.day, value.month, value.year]);
  return (
    <fieldset className="date-field">
      <legend>{label}</legend>
      <div className="date-parts">
        {(["day", "month", "year"] as const).map((part, index) => (
          <label key={part}>
            <span className="sr-only">
              {label}: {[t("día"), t("mes"), t("año")][index]}
            </span>
            <input
              inputMode="numeric"
              type="text"
              placeholder={[t("Día"), t("Mes"), t("Año")][index]}
              value={draft[part]}
              maxLength={part === "year" ? 4 : 2}
              aria-invalid={!!error}
              onChange={(event) => {
                if (!/^\d*$/.test(event.target.value)) return;
                const next = { ...draft, [part]: event.target.value };
                setDraft(next);
                const date = Object.fromEntries(
                  Object.entries(next)
                    .filter(([, text]) => text !== "")
                    .map(([key, text]) => [key, Number(text)]),
                );
                const problem = dateError(date) || validate?.(date) || "";
                setError(problem);
                if (!problem) onChange(date);
              }}
            />
          </label>
        ))}
      </div>
      {error && (
        <small className="field-error" role="alert">
          {error}
        </small>
      )}
    </fieldset>
  );
}
