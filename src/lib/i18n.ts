import { derived, writable } from "svelte/store";
import ru from "./ru.json";

type Language = {
  name: string;
  messages: Record<string, string>;
  lines: (count: number) => string;
};
// Register a catalog here to add a locale to the sidebar. Missing entries use English.
export const languages: Record<string, Language> = {
  en: { name: "English", messages: {}, lines: (n) => n + " lines" },
  ru: { name: "Русский", messages: ru, lines: (n) => "Строк: " + n },
};
const key = "toolbox:locale";
export const locale = writable("en");
export function chooseLanguage(id: string) {
  if (!Object.hasOwn(languages, id)) return;
  locale.set(id);
  document.documentElement.lang = id;
  document.title =
    languages[id].messages["Kade's Kaspersky config generator"] ??
    "Kade's Kaspersky config generator";
  try {
    localStorage.setItem(key, id);
  } catch {}
}
if (typeof window !== "undefined") {
  try {
    chooseLanguage(localStorage.getItem(key) ?? "en");
  } catch {}
}
export const t = derived(locale, (id) => {
  const { messages, lines } = languages[id];
  function translate(key: string, n = 0): string {
    if (key === "lines") return lines(n);
    if (Object.hasOwn(messages, key)) return messages[key];
    if (key.startsWith("Import failed. "))
      return translate("Import failed.") + " " + translate(key.slice(15));
    const line = key.match(/^(.+ on line) (\d+)\.$/);
    if (line) return translate(line[1]) + " " + line[2] + ".";
    for (const suffix of [
      " is required.",
      " must be an HTTPS URL without embedded credentials.",
    ]) {
      if (key.endsWith(suffix))
        return (
          translate(key.slice(0, -suffix.length)) + (messages[suffix] ?? suffix)
        );
    }
    return key;
  }
  return translate;
});
