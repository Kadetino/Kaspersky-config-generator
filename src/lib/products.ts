import { parse, stringify } from "yaml";

export const products = [
  {
    id: "web-console",
    title: "KSC Linux Web Console config",
    version: "17",
  },
  {
    id: "kuma",
    title: "KUMA inventory config",
    version: "4.6",
  },
  {
    id: "kcs",
    title: "Kaspersky Container Security",
    version: "2.5",
    icon: "M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10",
    url: "https://support.kaspersky.com/container-security/2.5/324941",
    note: "Helm overrides for a connected Kubernetes cluster with built-in services. Keep the original values.yaml in the chart and apply this file with -f values-config.yaml.",
  },
] as const;
export type ProductId = (typeof products)[number]["id"];
export type { Row, Section, State } from "./fields.ts";
import {
  type Row,
  type Section,
  type State,
  f,
  check,
  select,
  dns,
  host,
  path,
  port,
  fqdn,
  distinct,
} from "./fields.ts";
import {
  inventory,
  inventoryPanels,
  inventoryRow,
  inventoryDoc,
  inventoryErrors,
  importInventory,
} from "./inventory.ts";
const accounts = [
  "webConsoleAccount",
  "managementServiceAccount",
  "serviceWebConsoleAccount",
  "pluginAccount",
  "natsMessageQueueAccount",
];
const envKeys = [
  "CLICKHOUSE_ADMIN_PASSWORD",
  "S3_ROOT_USER",
  "S3_ROOT_PASSWORD",
  "POSTGRES_PASSWORD",
  "MCHD_USER",
  "MCHD_PASS",
  "APP_SECRET",
];
export const secrets = [
  "password",
  ...envKeys.filter((k) => !k.endsWith("_USER")),
];
export function newRow(group: string, n = 0): Row {
  if (group === "trusted")
    return {
      host: "",
      apiPort: "13299",
      oauth: "4444",
      proxy: "9050",
      iamCert: "/var/opt/kaspersky/klnagent_srv/iam/main_certificate.pem",
      pat: "/var/opt/kaspersky/klnagent_srv/iam/initial_token.txt",
      path: "/var/opt/kaspersky/klnagent_srv/1093/cert/klserver.cer",
      name: n ? "KSC Server " + (n + 1) : "KSC Server",
    };
  return inventoryRow(group, n);
}
export function initial(id: ProductId): State {
  if (id === "web-console")
    return {
      main: {
        address: "",
        ttl: "1095",
        custom: "",
        ...Object.fromEntries(accounts.map((k) => [k, ""])),
        port: "8080",
        lang: "1033",
        logging: "",
        eula: "",
        tls: "auto",
        domain: "",
        crt: "",
        key: "",
      },
      groups: { trusted: [newRow("trusted")] },
    };
  if (id === "kcs")
    return {
      main: {
        domain: "",
        namespaces: "ingress-nginx",
        ingress: "nginx",
        storage: "",
        registry: "repo.kcs.kaspersky.com",
        username: "",
        password: "",
        ...Object.fromEntries(
          envKeys.map((k) => [k, k.endsWith("_USER") ? "kcsuser" : ""]),
        ),
      },
      groups: {},
    };
  return inventory();
}
export function sections(id: ProductId, s: State): Section[] {
  const m = s.main;
  if (id === "web-console")
    return [
      {
        title: "Web Console",
        fields: [
          f("address", "Console address", "text", "console.example.com"),
          f("port", "Web Console port", "port"),
          select("lang", "Console language", [
            ["1033", "English"],
            ["1049", "Русский"],
            ["1031", "Deutsch"],
            ["1034", "Español"],
            ["2058", "Español (México)"],
            ["1036", "Français"],
            ["1040", "Italiano"],
            ["1041", "日本語"],
            ["1087", "Қазақша"],
            ["1045", "Polski"],
            ["1046", "Português (Brasil)"],
            ["1055", "Türkçe"],
            ["2052", "简体中文"],
            ["1028", "繁體中文"],
          ]),
          check("logging", "Enable activity logging"),
          check("eula", "Accept the Web Console EULA"),
        ],
      },
      {
        title: "Trusted Administration Servers",
        group: "trusted",
        note: "For servers with IAM, use the exact IAM host configured during installation. Display names must be unique.",
        min: 1,
        fields: [
          f("host", "Server address", "text", "ksc.example.com"),
          f("oauth", "IAM OAuth port", "port"),
          f("proxy", "IAM proxy port", "port"),
          f("iamCert", "IAM certificate path"),
          f("pat", "IAM token path"),
          f("apiPort", "OpenAPI port", "port"),
          f("path", "Server certificate path"),
          f("name", "Display name"),
        ],
      },
      {
        title: "TLS certificates",
        fields: [
          f("ttl", "Internal certificate lifetime (days)", "id"),
          select("tls", "Certificate source", [
            ["auto", "Installer default"],
            ["self", "Self-signed"],
            ["custom", "Custom PEM files"],
          ]),
          ...(m.tls === "self"
            ? [f("domain", "Console FQDN")]
            : m.tls === "custom"
              ? [
                  f("crt", "Certificate file"),
                  f("key", "Unencrypted private key file"),
                ]
              : []),
        ],
      },
      {
        title: "Service accounts",
        note: "Installer-managed accounts are recommended. Custom accounts must all use the same group.",
        fields: [
          check("custom", "Use custom accounts"),
          ...(m.custom
            ? accounts.map((k) => f(k, k, "text", "group:user"))
            : []),
        ],
      },
    ];
  if (id === "kcs")
    return [
      {
        title: "Cluster and ingress",
        fields: [
          f("domain", "Application domain", "text", "kcs.example.com"),
          f("namespaces", "Ingress namespaces (comma-separated)"),
          f("ingress", "Ingress class"),
          f("storage", "Storage class (optional)"),
        ],
      },
      {
        title: "Image registry",
        fields: [
          f("registry", "Registry host"),
          f("username", "Registry username"),
          f("password", "Registry password", "secret"),
        ],
      },
      {
        title: "Service credentials",
        note: "Keep APP_SECRET safe and unchanged across upgrades. Downloads contain plaintext secrets. Preview and copy hide them.",
        fields: envKeys.map((k) =>
          f(k, k, secrets.includes(k) ? "secret" : "text"),
        ),
      },
    ];
  return inventoryPanels(s);
}
export function filename(id: ProductId, s: State) {
  return id === "web-console"
    ? "ksc-web-console-setup.json"
    : id === "kcs"
      ? "values-config.yaml"
      : s.main.mode + ".inventory.yml";
}
const number = (v: string) =>
  /^\d+$/.test(v) && Number.isSafeInteger(+v) ? +v : v;
const namespaces = (v: string) => v.split(",").map((x) => x.trim());
export function documentFor(id: ProductId, s: State, mask = true) {
  const { main: m, groups: g } = s;
  if (id === "web-console")
    return {
      webConsoleAddress: m.address,
      internalCertsTTLDays: number(m.ttl),
      ...(m.custom
        ? Object.fromEntries(accounts.map((key) => [key, m[key]]))
        : {}),
      port: number(m.port),
      defaultLangId: +m.lang,
      enableLog: !!m.logging,
      trusted: Object.fromEntries(
        g.trusted.map((r, i) => [
          !r.name || g.trusted.findIndex((x) => x.name === r.name) !== i
            ? "<server " + (i + 1) + ">"
            : r.name,
          {
            iamHost: r.host,
            iamOAuthPort: number(r.oauth),
            iamProxyPort: number(r.proxy),
            iamCertPath: r.iamCert,
            iamPATPath: r.pat,
            kscPort: number(r.apiPort),
            kscCertPath: r.path,
          },
        ]),
      ),
      acceptEula: !!m.eula,
      ...(m.tls === "custom"
        ? { certPath: m.crt, keyPath: m.key }
        : m.tls === "self"
          ? { certDomain: m.domain }
          : {}),
    };
  if (id === "kcs") {
    const value = (k: string) =>
      mask && secrets.includes(k) ? "[hidden]" : m[k];
    return {
      default: {
        domain: m.domain,
        networkPolicies: {
          ingressControllerNamespaces: namespaces(m.namespaces),
        },
        ...(m.storage ? { storageClass: m.storage } : {}),
      },
      ingressController: { kcs: { ingressClass: m.ingress } },
      pullSecret: {
        "kcs-pullsecret": {
          registry: m.registry,
          username: m.username,
          password: value("password"),
        },
      },
      secret: {
        infracreds: {
          envs: Object.fromEntries(envKeys.map((k) => [k, value(k)])),
        },
      },
    };
  }
  return inventoryDoc(s);
}
export function render(id: ProductId, s: State, mask = true) {
  const doc = documentFor(id, s, mask);
  return id === "web-console"
    ? JSON.stringify(doc, null, 2)
    : stringify(doc, {
        lineWidth: 0,
        nullStr: "",
        defaultStringType: "QUOTE_DOUBLE",
        defaultKeyType: "PLAIN",
        aliasDuplicateObjects: false,
      }).trimEnd();
}

export function issues(
  id: ProductId,
  s: State,
  t: (key: string) => string = (x) => x,
) {
  const { main: m, groups: g } = s;
  const errors: string[] = [];
  const verify = (ok: unknown, msg: string, where = "") => {
    if (!ok) errors.push(where + t(msg));
  };
  if (id === "web-console") {
    verify(
      dns(m.address) && host(m.address) && !/^\d+(\.\d+){3}$/.test(m.address),
      "Enter a valid console address.",
    );
    verify(port(m.port), "Use a Web Console port from 1 to 65535.");
    verify(m.eula, "Review and accept the Web Console EULA.");
    verify(
      /^[1-9]\d*$/.test(m.ttl) && Number.isSafeInteger(+m.ttl),
      "Enter a positive lifetime in days.",
    );
    if (m.custom)
      verify(
        accounts.every(
          (k) =>
            /^[^:\s]+:[^:\s]+$/.test(m[k]) &&
            m[k].split(":")[0] === m[accounts[0]].split(":")[0],
        ),
        "Specify all five accounts as group:user in one group.",
      );
    verify(
      distinct(g.trusted.map((r) => r.name.trim().toLowerCase())),
      "Use unique display names.",
    );
    for (const [i, r] of g.trusted.entries()) {
      const prefix = t("Administration Server") + " " + (i + 1) + " · ";
      verify(
        host(r.host) &&
          dns(r.host) &&
          !/^\d+(\.\d+){3}$/.test(r.host) &&
          port(r.apiPort),
        "Check the server address and OpenAPI port.",
        prefix,
      );
      verify(
        path(r.path) && r.name.trim(),
        "Enter a certificate path and display name.",
        prefix,
      );
      verify(
        port(r.oauth) && port(r.proxy) && path(r.iamCert) && path(r.pat),
        "Check IAM ports, certificate and token paths.",
        prefix,
      );
    }
    if (m.tls === "self") verify(fqdn(m.domain), "Enter the console FQDN.");
    if (m.tls === "custom")
      verify(
        path(m.crt) && path(m.key) && m.crt !== m.key,
        "Enter separate absolute paths for the certificate and key.",
      );
  } else if (id === "kcs") {
    const ns = namespaces(m.namespaces);
    verify(
      fqdn(m.domain) && m.domain === m.domain.toLowerCase(),
      "Use a lowercase application FQDN.",
    );
    verify(
      distinct(ns) &&
        ns.every((x) => dns(x) && !x.includes(".") && x === x.toLowerCase()),
      "Enter unique Kubernetes namespaces.",
    );
    verify(
      [m.ingress, ...(m.storage ? [m.storage] : [])].every(
        (x) => dns(x) && x === x.toLowerCase(),
      ),
      "Check the ingress and storage class names.",
    );
    const [reg, p, ...extra] = m.registry.split(":");
    verify(
      host(reg) &&
        !extra.length &&
        (p === undefined || port(p)) &&
        m.username.trim(),
      "Enter a registry host, optional port and username.",
    );
    for (const k of [...envKeys, "password"])
      verify(
        m[k].trim() && m[k] !== "[hidden]",
        "Value required.",
        t(k === "password" ? "Registry password" : k) + " · ",
      );
  } else {
    return inventoryErrors(s, t);
  }
  return errors;
}

// Import only the supported profile. Never drop unrecognized chart or inventory settings silently.
function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (
    !a ||
    !b ||
    typeof a !== "object" ||
    typeof b !== "object" ||
    Array.isArray(a) !== Array.isArray(b)
  )
    return false;
  return (
    Object.keys(a).length === Object.keys(b).length &&
    Object.entries(a).every(
      ([k, v]) =>
        Object.hasOwn(b, k) && same(v, (b as Record<string, unknown>)[k]),
    )
  );
}
export function read(id: ProductId, text: string): State {
  if (text.length > 32 * 1024 * 1024) throw Error();
  const doc =
    id === "web-console"
      ? JSON.parse(text)
      : parse(text, { maxAliasCount: 0, logLevel: "silent" });
  const s = initial(id),
    m = s.main,
    g = s.groups;
  const yes = (v: boolean) => (v ? "1" : "");
  if (id === "web-console") {
    Object.assign(m, {
      address: doc.webConsoleAddress,
      ttl: String(doc.internalCertsTTLDays ?? 1095),
      custom: yes(accounts.some((k) => Object.hasOwn(doc, k))),
      ...Object.fromEntries(accounts.map((k) => [k, doc[k] ?? ""])),
      port: String(doc.port),
      lang: String(doc.defaultLangId ?? 1033),
      logging: yes(doc.enableLog),
      eula: yes(doc.acceptEula),
      tls: doc.certPath ? "custom" : doc.certDomain ? "self" : "auto",
      domain: doc.certDomain ?? "",
      crt: doc.certPath ?? "",
      key: doc.keyPath ?? "",
    });
    doc.defaultLangId ??= 1033;
    doc.enableLog ??= false;
    doc.acceptEula ??= false;
    doc.internalCertsTTLDays ??= 1095;
    g.trusted = Object.keys(doc.trusted).map((name) => {
      const x = doc.trusted[name];
      return {
        ...newRow("trusted"),
        name,
        host: x.iamHost,
        apiPort: String(x.kscPort),
        path: x.kscCertPath,
        ...(x.iamHost !== undefined
          ? {
              oauth: String(x.iamOAuthPort),
              proxy: String(x.iamProxyPort),
              iamCert: x.iamCertPath,
              pat: x.iamPATPath,
            }
          : {}),
      };
    });
    if (!g.trusted.length) throw Error();
  } else if (id === "kcs") {
    const d = doc.default,
      p = doc.pullSecret["kcs-pullsecret"];
    Object.assign(m, {
      domain: d.domain,
      storage: d.storageClass ?? "",
      namespaces: d.networkPolicies.ingressControllerNamespaces.join(", "),
      ingress: doc.ingressController.kcs.ingressClass,
      registry: p.registry,
      username: p.username,
      password: p.password,
    });
    for (const k of envKeys) m[k] = doc.secret.infracreds.envs[k];
  } else {
    return importInventory(doc);
  }
  if (
    ![m, ...Object.values(g).flat()].every((row) =>
      Object.values(row).every(
        (v) => typeof v === "string" && !/[\r\n\0]/.test(v),
      ),
    )
  )
    throw Error();
  for (const section of sections(id, s))
    for (const field of section.fields)
      if (
        !section.group &&
        field.options &&
        !field.options.some(([key]) => key === m[field.key])
      )
        throw Error();
  if (!same(doc, documentFor(id, s, false))) throw Error();
  if (id === "kcs")
    for (const key of secrets) if (m[key] === "[hidden]") m[key] = "";
  return s;
}
