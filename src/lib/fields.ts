export type Row = Record<string, string>;
export type State = { main: Row; groups: Record<string, Row[]> };
type Field = {
  key: string;
  label: string;
  kind: string;
  hint: string;
  when?: (row: Row) => boolean;
  options?: string[][];
};
export type Section = {
  title: string;
  fields: Field[];
  note?: string;
  group?: string;
  min?: number;
  max?: number;
  extra?: Field[];
};
export const f = (
  key: string,
  label: string,
  kind = "text",
  hint = "",
): Field => ({
  key,
  label,
  kind,
  hint,
});
export const check = (key: string, label: string) => f(key, label, "check");
export const select = (
  key: string,
  label: string,
  options: string[][],
): Field => ({
  ...f(key, label, "select"),
  options,
});
export const dns = (v: string) =>
  v.length <= 253 &&
  v.split(".").every((x) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(x));
export const fqdn = (v: string) =>
  dns(v) && v.includes(".") && !/^\d+$/.test(v.split(".").at(-1)!);
export const ip = (v: string) => {
  if (v.includes(":")) {
    if (!/^[a-f\d:.]+$/i.test(v)) return false;
    try {
      return new URL("http://[" + v + "]/").hostname !== "[::]";
    } catch {
      return false;
    }
  }
  return (
    v !== "0.0.0.0" &&
    v.split(".").length === 4 &&
    v.split(".").every((x) => /^(0|[1-9]\d{0,2})$/.test(x) && +x <= 255)
  );
};
export const host = (v: string) => ip(v) || (dns(v) && !/^([\d.]+)$/.test(v));
export const path = (v: string) => /^\/[^|\r\n]+$/.test(v) && !v.endsWith("/");
export const port = (v: string) => /^[1-9]\d{0,4}$/.test(v) && +v <= 65535;
export const distinct = (a: string[]) => new Set(a).size === a.length;
