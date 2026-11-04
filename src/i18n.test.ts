import { afterEach, describe, expect, it } from "vitest";
import { getLanguage, resolveLanguage, setLanguage, t } from "./i18n";
import { dateError, formatDate, fullName, emptyPerson } from "./model";
import english from "./locales/en.json";

afterEach(() => setLanguage("es"));
describe("language preferences and data boundaries", () => {
  it("honors a saved preference, then the device language, with Spanish fallback", () => {
    expect(resolveLanguage("es", "en-GB")).toBe("es");
    expect(resolveLanguage("en", "es-ES")).toBe("en");
    expect(resolveLanguage(null, "en-US")).toBe("en");
    expect(resolveLanguage("invalid", "fr-FR")).toBe("es");
  });
  it("translates messages, dates and validation without translating user data", () => {
    setLanguage("en");
    expect(getLanguage()).toBe("en");
    expect(t("Añadir persona")).toBe("Add person");
    expect(dateError({ month: 13 })).toBe(
      "The month must be between 1 and 12.",
    );
    expect(formatDate({ day: 4, month: 1, year: 2000 })).toBe("4 Jan 2000");
    expect(
      fullName({ ...emptyPerson(), name: "Nombre", lastName1: "Familia" }),
    ).toBe("Nombre Familia");
    expect(t("Abrir {0}", ["Árbol {1} $&"])).toBe("Open Árbol {1} $&");
    setLanguage("es");
    expect(t("Añadir persona")).toBe("Añadir persona");
  });
  it("preserves all interpolation parameters in the English catalog", () => {
    for (const [spanish, translated] of Object.entries(english)) {
      const parameters = (text: string) =>
        [...text.matchAll(/\{\d+\}/g)].map((m) => m[0]).sort();
      expect(translated.trim().length, spanish).toBeGreaterThan(0);
      expect(parameters(translated), spanish).toEqual(parameters(spanish));
    }
  });
});
