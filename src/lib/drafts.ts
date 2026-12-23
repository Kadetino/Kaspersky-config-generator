import { writable } from "svelte/store";

export function draft(name: string, initial: string) {
  const key = "kaspersky:generator:v1:" + name;
  const warning = writable("");
  let active = false,
    previous = initial;
  return {
    warning,
    restore(load: (raw: string) => void) {
      try {
        const raw = localStorage.getItem(key);
        if (raw !== null) {
          load(raw);
          previous = raw;
        }
      } catch {
        warning.set(
          "Could not restore this draft. Edit or reset the form to start a new draft.",
        );
      }
      active = true;
    },
    save(raw: string, force = false) {
      if (!active || (!force && raw === previous)) return;
      try {
        if (raw === initial || force) localStorage.removeItem(key);
        else localStorage.setItem(key, raw);
        previous = raw;
        warning.set("");
      } catch {
        warning.set(
          "Local storage unavailable. Changes may not survive a reload.",
        );
      }
    },
    reset() {
      this.save(initial, true);
    },
  };
}
