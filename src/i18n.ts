import { useSyncExternalStore } from "react";
import english from "./locales/en.json";

export type Language = "es" | "en";
const STORAGE_KEY = "raices-language";
const listeners = new Set<() => void>();
export function resolveLanguage(
  saved: string | null,
  preferred: string,
): Language {
  if (saved === "es" || saved === "en") return saved;
  return preferred.toLowerCase().startsWith("en") ? "en" : "es";
}
let language: Language = "es";
if (typeof window !== "undefined") {
  let saved: string | null = null;
  try {
    saved = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    /* Storage may be unavailable. */
  }
  language = resolveLanguage(saved, window.navigator.language);
  updateDocumentLanguage();
}

function updateDocumentLanguage() {
  document.documentElement.lang = language;
  document.title =
    language === "en"
      ? "Raíces · Your family history"
      : "Raíces · Tu historia familiar";
}

export const getLanguage = () => language;
export function setLanguage(next: Language) {
  if (next !== "es" && next !== "en") return;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* Keep working in memory. */
    }
  }
  if (language === next) return;
  language = next;
  if (typeof window !== "undefined") updateDocumentLanguage();
  listeners.forEach((listener) => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export function useLanguage() {
  return useSyncExternalStore(subscribe, getLanguage, () => "es" as Language);
}

// Spanish source messages are stable keys. Interpolated user data is never translated.
export function t(message: string, values: readonly unknown[] = []): string {
  const text =
    language === "en"
      ? ((english as Record<string, string>)[message] ?? message)
      : message;
  return text.replace(/\{(\d+)\}/g, (token, index: string) =>
    Number(index) < values.length ? String(values[Number(index)]) : token,
  );
}
