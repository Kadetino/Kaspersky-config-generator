export const sslModes = [
  "disable",
  "allow",
  "prefer",
  "require",
  "verify-ca",
  "verify-full",
] as const;

export const requiresDbCertificate = (mode: string) =>
  mode === "verify-full" || mode === "verify-ca" || mode === "require";

export const tlsServices = [
  { key: "privateapi", label: "Private API" },
  { key: "publicapi", label: "Public API" },
  { key: "vm", label: "VM" },
] as const;

const emptyPaths = () => ({ certpath: "", keypath: "" });

function emptyExistingTls() {
  return {
    type: "ca",
    services: {
      ca: { certpath: "" },
      privateapi: emptyPaths(),
      publicapi: emptyPaths(),
      vm: emptyPaths(),
    },
  };
}

export function emptyUnattendedConfig() {
  return {
    eulaAccepted: false,
    privacyPolicyAccepted: false,
    ksnAgreementAccepted: false,
    database: {
      host: "",
      port: 5432 as number | undefined,
      dbname: "",
      dbschema: "",
      dbuser: "",
      dbpassword: "",
      dbssl: { mode: "", certpath: undefined as string | undefined },
    },
    proxy: {
      enabled: false,
      host: undefined as string | undefined,
      port: undefined as number | undefined,
      login: undefined as string | undefined,
      password: undefined as string | undefined,
    },
    ksc: {
      apiurl: "",
      iamproxyurl: "",
      users: {
        worker: { username: "", password: "" },
        scanner: { username: "", password: "" },
      },
    },
    tls: { certificates: "generate", existing: emptyExistingTls() },
  };
}

export type UnattendedConfig = ReturnType<typeof emptyUnattendedConfig>;
export const configGeneratorTitle = "Kaspersky VM install config";
export const configFilename = "vm_answers.json";
export const redacted = "[hidden]";

export function serializeConfig(
  config: UnattendedConfig,
  hidePasswords = false,
  visible: Partial<
    Record<"database" | "proxy" | "worker" | "scanner", boolean>
  > = {},
) {
  const { tls, ...fields } = structuredClone(config);
  const { ca, ...servicePaths } = tls.existing.services;
  const output = {
    ...fields,
    tls: {
      certificates: tls.certificates,
      existing:
        tls.certificates === "existing"
          ? {
              type: tls.existing.type,
              services: {
                ca: tls.existing.type === "ca" ? ca : undefined,
                ...servicePaths,
              },
            }
          : undefined,
    },
  };
  if (!output.proxy.enabled) output.proxy = emptyUnattendedConfig().proxy;
  if (
    !requiresDbCertificate(output.database.dbssl.mode) ||
    !output.database.dbssl.certpath
  )
    output.database.dbssl.certpath = undefined;
  if (!output.proxy.login) output.proxy.login = undefined;
  if (!output.proxy.password) output.proxy.password = undefined;
  if (hidePasswords) {
    if (!visible.database && output.database.dbpassword)
      output.database.dbpassword = redacted;
    if (!visible.proxy && output.proxy.password)
      output.proxy.password = redacted;
    for (const key of ["worker", "scanner"] as const) {
      const account = output.ksc.users[key];
      if (!visible[key] && account.password) account.password = redacted;
    }
  }
  return JSON.stringify(output, null, 2) + "\n";
}

// Reject unknown fields instead of silently dropping installer settings.
export function readUnattendedConfig(text: string): UnattendedConfig {
  const optionalFields = new Map<string, string>([
    ["database.dbssl.certpath", "string"],
    ["proxy.host", "string"],
    ["proxy.port", "number"],
    ["proxy.login", "string"],
    ["proxy.password", "string"],
  ]);
  const optionalObjects = new Set(["tls.existing", "tls.existing.services.ca"]);
  function checkShape(value: unknown, template: unknown, path = ""): boolean {
    if (typeof template !== "object" || template === null)
      return typeof value === typeof template;
    if (typeof value !== "object" || value === null || Array.isArray(value))
      return false;
    const record = value as Record<string, unknown>;
    return (
      Object.keys(record).every((key) => Object.hasOwn(template, key)) &&
      Object.entries(template).every(([key, child]) => {
        const field = path ? `${path}.${key}` : key;
        if (optionalObjects.has(field) && !Object.hasOwn(record, key))
          return true;
        const optionalType = optionalFields.get(field);
        if (optionalType)
          return (
            !Object.hasOwn(record, key) || typeof record[key] === optionalType
          );
        return (
          Object.hasOwn(record, key) && checkShape(record[key], child, field)
        );
      })
    );
  }

  const value: unknown = JSON.parse(text);
  if (
    typeof value === "object" &&
    value !== null &&
    "ksnAggreementAccepted" in value &&
    !Object.hasOwn(value, "ksnAgreementAccepted")
  ) {
    Object.assign(value, { ksnAgreementAccepted: value.ksnAggreementAccepted });
    Reflect.deleteProperty(value, "ksnAggreementAccepted");
  }
  if (!checkShape(value, emptyUnattendedConfig()))
    throw new Error(
      "The field names or value types do not match the supported VM 1.1 configuration.",
    );
  const config = value as UnattendedConfig;
  if (
    config.tls.certificates !== "generate" &&
    config.tls.certificates !== "existing"
  )
    throw new Error('TLS mode must be "generate" or "existing".');
  if (config.tls.certificates === "existing" && !config.tls.existing)
    throw new Error("Existing TLS mode requires the tls.existing section.");
  if (
    config.tls.existing &&
    !["ca", "selfsigned"].includes(config.tls.existing.type)
  )
    throw new Error(
      'Existing TLS certificate type must be "ca" or "selfsigned".',
    );
  config.tls.existing ??= emptyExistingTls();
  config.tls.existing.services.ca ??= { certpath: "" };
  if (config.proxy.enabled) config.proxy.port ??= 8080;
  return config;
}

export function configIssues(config: UnattendedConfig): string[] {
  const issues: string[] = [];
  const { database, ksc, proxy, tls } = config;
  if (!config.eulaAccepted) issues.push("Review and accept the EULA.");
  if (!config.privacyPolicyAccepted)
    issues.push("Review and accept the privacy policy.");
  const required = [
    [database.host, "Database host"],
    [database.dbname, "Database name"],
    [database.dbschema, "Database schema"],
    [database.dbuser, "Database username"],
    [database.dbpassword, "Database password"],
    [ksc.users.worker.username, "KSC worker username"],
    [ksc.users.worker.password, "KSC worker password"],
    [ksc.users.scanner.username, "KSC scanner username"],
    [ksc.users.scanner.password, "KSC scanner password"],
  ];
  for (const [value, label] of required) {
    if (!value.trim() || value === redacted)
      issues.push(`${label} is required.`);
  }
  const { port } = database;
  const validPort = (value: number | undefined) =>
    value !== undefined &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 65535;
  if (!validPort(port))
    issues.push("Database port must be an integer from 1 to 65535.");
  if (!sslModes.some((mode) => mode === database.dbssl.mode))
    issues.push("Choose a database SSL mode.");
  if (
    requiresDbCertificate(database.dbssl.mode) &&
    !database.dbssl.certpath?.trim()
  )
    issues.push("Database SSL certificate path is required for this mode.");
  if (proxy.enabled) {
    if (!proxy.host?.trim()) issues.push("Proxy host is required.");
    if (!validPort(proxy.port))
      issues.push("Proxy port must be an integer from 1 to 65535.");
    if (proxy.password === redacted)
      issues.push("Replace the masked proxy password with the real value.");
    if (Boolean(proxy.login?.trim()) !== Boolean(proxy.password))
      issues.push(
        "Enter both proxy credentials, or leave both blank for anonymous access.",
      );
  }
  if (tls.certificates === "existing") {
    if (tls.existing.type === "ca" && !tls.existing.services.ca.certpath.trim())
      issues.push("Corporate CA certificate chain path is required.");
    for (const { key, label } of tlsServices) {
      const { certpath, keypath } = tls.existing.services[key];
      if (!certpath.trim())
        issues.push(`${label} TLS certificate path is required.`);
      if (!keypath.trim())
        issues.push(`${label} TLS private key path is required.`);
    }
  }
  for (const [value, label] of [
    [ksc.apiurl, "KSC API URL"],
    [ksc.iamproxyurl, "IAM proxy URL"],
  ]) {
    try {
      const url = new URL(value);
      if (
        url.protocol !== "https:" ||
        !url.hostname ||
        url.username ||
        url.password
      )
        throw new Error();
    } catch {
      issues.push(
        `${label} must be an HTTPS URL without embedded credentials.`,
      );
    }
  }
  return issues;
}

export function vmDraft(config: UnattendedConfig) {
  const safe = structuredClone(config);
  safe.database.dbpassword = "";
  delete safe.proxy.password;
  for (const user of Object.values(safe.ksc.users)) user.password = "";
  for (const key of ["apiurl", "iamproxyurl"] as const) {
    if (safe.ksc[key].includes("@")) safe.ksc[key] = "";
  }
  return JSON.stringify(safe);
}

export function importVM(text: string, draft = false) {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("Choose a valid vm_answers.json file.");
  }
  const emptyPort = draft && raw?.database?.port === undefined;
  const emptyProxy = draft && raw?.proxy?.port === undefined;
  if (emptyPort && raw?.database) raw.database.port = 5432;
  const config = readUnattendedConfig(JSON.stringify(raw));
  if (emptyPort) config.database.port = undefined;
  if (emptyProxy) config.proxy.port = undefined;
  if (
    config.database.dbssl.mode &&
    !sslModes.some((m) => m === config.database.dbssl.mode)
  )
    throw new Error("Unsupported database SSL mode.");
  if (config.database.dbpassword === redacted) config.database.dbpassword = "";
  if (config.proxy.password === redacted) delete config.proxy.password;
  for (const user of Object.values(config.ksc.users))
    if (user.password === redacted) user.password = "";
  return config;
}
