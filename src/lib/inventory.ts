import {
  type Row,
  type State,
  type Section,
  f,
  check,
  select,
  ip,
  fqdn,
  port,
  path,
} from "./fields.ts";
export const modes = ["single", "distributed"];
const service = ["collector", "correlator", "storage"];
const roles = ["core", "core_peers", "metrics", ...service];
const names: Row = {
  core: "Core",
  core_peers: "Additional cores",
  metrics: "Metrics",
  collector: "Collectors",
  correlator: "Correlators",
  storage: "Storage",
};
const unique = (group: string) => ["core", "metrics"].includes(group);
const yes = (v: unknown) => (v ? "1" : "");
const n = (v: string) => (/^\d+$/.test(v) && Number.isSafeInteger(+v) ? +v : v);
const positive = (v: string) =>
  /^[1-9]\d*$/.test(v) && Number.isSafeInteger(+v);
export function inventoryRow(group: string, i = 0): Row {
  return {
    host: "",
    ip: "",
    sshPort: "",
    ...(group.startsWith("core")
      ? { raft_node_addr: "", raft_node_listen: "" }
      : {}),
    ...(group === "storage"
      ? {
          shard: String(Math.floor(i / 2) + 1),
          replica: String((i % 2) + 1),
          keeper: i < 3 ? String(i + 1) : "",
        }
      : {}),
  };
}
export function inventory(mode = "single"): State {
  if (!modes.includes(mode)) throw Error();
  const single = mode === "single";
  const main: Row = {
    mode,
    connection: single ? "local" : "ssh",
    user: "root",
    port: "",
    key: "",
    method: "sudo",
    demo: yes(single),
    etc: "",
    manual: "",
    globalPort: "",
  };
  const groups: State["groups"] = {};
  for (const role of roles) {
    const count = unique(role)
      ? 1
      : role === "storage" && mode === "distributed"
        ? 4
        : service.includes(role)
          ? 1
          : 0;
    groups[role] = Array.from({ length: count }, (_, i) =>
      inventoryRow(role, i),
    );
    for (const suffix of ["Port", "User", "Key", "Method"])
      main[role + suffix] = "";
  }
  return { main, groups };
}
const modeField = select(
  "mode",
  "Inventory file",
  modes.map((mode) => [mode, mode + ".inventory.yml"]),
);
function connection(m: Row, p = "") {
  return [
    f(p + "user", "SSH user", "text", "root"),
    ...(m[p + "user"] !== "root"
      ? [
          select(p + "method", "Privilege elevation", [
            ["sudo", "sudo"],
            ["su", "su"],
          ]),
        ]
      : []),
    ...(p || m.connection === "ssh"
      ? [
          f(p + "port", "SSH port", "port", m.globalPort || "22"),
          f(
            p + "key",
            "SSH key path (optional)",
            "text",
            "/home/admin/.ssh/id_rsa",
          ),
        ]
      : []),
  ];
}
function active(m: Row) {
  switch (m.mode) {
    case "single":
      return ["core"];
    case "distributed":
      return ["core", "core_peers", "metrics", ...service];
    default:
      throw Error();
  }
}
export function inventoryPanels({ main: m }: State): Section[] {
  const single = m.mode === "single";
  const panels: Section[] = [
    {
      title: "Deployment",
      fields: [
        modeField,
        check("etc", "Populate /etc/hosts"),
        check("demo", "Create demo services"),
        check("manual", "Manage firewall rules manually"),
      ],
    },
    {
      title: "Ansible · KUMA",
      fields: [
        ...(single
          ? [
              select("connection", "Connection", [
                ["local", "Local"],
                ["ssh", "SSH"],
              ]),
            ]
          : []),
        ...(m.connection === "ssh"
          ? [f("globalPort", "Global SSH port", "port", "22")]
          : []),
        ...connection(m),
      ],
    },
  ];
  for (const group of active(m)) {
    const core = !single && group.startsWith("core"),
      storage = group === "storage";
    const min = unique(group) ? 1 : group === "core_peers" ? 0 : 1;
    const fields = [
      f(
        "host",
        "Host FQDN",
        "text",
        group.replaceAll("_", "-") + ".example.com",
      ),
      f("ip", m.etc ? "IP address" : "IP address (optional)", "text", "ip"),
      ...(!single
        ? [
            f(
              "sshPort",
              "SSH port override",
              "port",
              m[group + "Port"] || m["port"] || m.globalPort || "22",
            ),
          ]
        : []),
      ...(core
        ? [
            f(
              "raft_node_addr",
              "Raft advertised address",
              "text",
              "core.example.com:7209",
            ),
            f(
              "raft_node_listen",
              "Raft listen address",
              "text",
              "192.0.2.1:7209",
            ),
          ]
        : []),
      ...(storage
        ? [
            f("shard", "Shard ID", "id"),
            f("replica", "Replica ID", "id"),
            f("keeper", "Keeper ID", "id"),
          ]
        : []),
    ];
    const note =
      group === "core_peers"
        ? "Optional. Add peers in pairs on separate hosts. Raft uses the host FQDN and port 7209 by default."
        : core
          ? "Set both Raft addresses or leave both blank. The advertised address cannot change after first start."
          : storage
            ? "IDs apply to fresh demo services only. Use 0 for an unused role. For a dedicated Keeper, set shard and replica to 0."
            : undefined;
    panels.push({
      title: single ? "All services" : names[group],
      fields,
      group,
      min,
      max: unique(group) ? 1 : undefined,
      note,
      extra: !single
        ? [
            f(
              group + "Port",
              "Group SSH port",
              "port",
              m["port"] || m.globalPort || "22",
            ),
            f(group + "User", "Group user", "text", m["user"]),
            f(group + "Key", "Group key path", "text", m["key"]),
            f(
              group + "Method",
              "Group privilege elevation",
              "text",
              m["method"],
            ),
          ]
        : [],
    });
  }
  return panels;
}
function ansible(m: Row, p = "") {
  const user = m[p + "user"],
    ssh = p || m.connection === "ssh";
  return {
    ansible_connection: ssh ? "ssh" : "local",
    ansible_user: user,
    ...(user !== "root"
      ? { ansible_become: true, ansible_become_method: m[p + "method"] }
      : {}),
    ...(ssh && m[p + "port"] ? { ansible_port: n(m[p + "port"]) } : {}),
    ...(ssh && m[p + "key"]
      ? { ansible_ssh_private_key_file: m[p + "key"] }
      : {}),
  };
}
function vars(m: Row) {
  return {
    deploy_to_k8s: false,
    need_transfer: false,
    ...(m.mode !== "single" || m.etc ? { generate_etc_hosts: !!m.etc } : {}),
    deploy_example_services: !!m.demo,
    no_firewall_actions: !!m.manual,
    ...(m.globalPort && m.connection === "ssh"
      ? { ansible_port: n(m.globalPort) }
      : {}),
  };
}
export function inventoryDoc({ main: m, groups: g }: State) {
  const single = m.mode === "single";
  const children: Record<string, unknown> = {};
  const current = active(m);
  for (const role of single ? ["core", "metrics", ...service] : current) {
    const target = children;
    const rows = single ? g.core : current.includes(role) ? g[role] : [];
    if (!rows.length) {
      continue;
    }
    const hosts: Record<string, unknown> = Object.create(null);
    for (const [i, r] of rows.entries()) {
      const name = r.host || "<" + role + "-" + (i + 1) + ">";
      const settings: Record<string, unknown> = {};
      if (r.ip) settings.ip = r.ip;
      if (!single && r.sshPort) settings.ansible_port = n(r.sshPort);
      if (role.startsWith("core")) {
        if ((!single && r.raft_node_addr) || role === "core")
          settings.raft_node_addr = single ? "" : r.raft_node_addr;
        if (!single && r.raft_node_listen)
          settings.raft_node_listen = r.raft_node_listen;
      }
      if (role === "storage") {
        if (single)
          Object.assign(settings, { shard: 1, replica: 1, keeper: 1 });
        else
          for (const key of ["shard", "replica", "keeper"])
            if (r[key]) settings[key] = n(r[key]);
      }
      hosts[Object.hasOwn(hosts, name) ? "<duplicate-" + i + ">" : name] =
        Object.keys(settings).length ? settings : null;
    }
    const u = m[role + "User"],
      method = m[role + "Method"],
      key = m[role + "Key"];
    const overrides = {
      ...(m[role + "Port"] ? { ansible_port: n(m[role + "Port"]) } : {}),
      ...(u ? { ansible_user: u, ansible_become: u !== "root" } : {}),
      ...(key ? { ansible_ssh_private_key_file: key } : {}),
      ...(method || (u && u !== "root")
        ? { ansible_become_method: method || m["method"] }
        : {}),
    };
    target["kuma_" + role] = {
      ...(!single && Object.keys(overrides).length ? { vars: overrides } : {}),
      hosts,
    };
  }
  return {
    all: { vars: vars(m) },
    kuma: {
      vars: {
        ...ansible(m),
      },
      children,
    },
  };
}

function endpoint(value: string, listen = false) {
  const index = value.lastIndexOf(":");
  const name = value.slice(0, index);
  return (
    index > 0 &&
    port(value.slice(index + 1)) &&
    (listen ? ip(name.replace(/^\[(.*)\]$/, "$1")) : fqdn(name))
  );
}
export function inventoryErrors(s: State, t: (key: string) => string) {
  const { main: m, groups: g } = s,
    single = m.mode === "single";
  const errors: string[] = [];
  const verify = (ok: unknown, msg: string, where = "") => {
    if (!ok) errors.push(where + t(msg));
  };
  for (const p of [""]) {
    verify(
      /^[a-z_][\w.-]*[$]?$/i.test(m[p + "user"]),
      "Check the SSH user and port.",
      "",
    );
    if (p || m.connection === "ssh") {
      verify(
        !m[p + "port"] || port(m[p + "port"]),
        "Invalid SSH port.",
        "KUMA · ",
      );
      verify(
        !m[p + "key"] || (path(m[p + "key"]) && !/[{}\s]/.test(m[p + "key"])),
        "Use an absolute SSH key path without spaces.",
      );
    }
  }
  if (m.connection === "ssh")
    verify(!m.globalPort || port(m.globalPort), "Invalid SSH port.");
  const visible = active(m);
  if (visible.includes("core_peers"))
    verify(
      g.core_peers.length % 2 === 0,
      "Add an even number of additional cores.",
    );
  const seen = new Map<string, string>(),
    addresses = new Map<string, string>(),
    pairs = new Set<string>(),
    keepers = new Set<string>();
  const raft = new Set<string>();
  for (const group of visible) {
    const local = new Set<string>(),
      core = group.startsWith("core");
    const title = t(single ? "All services" : names[group]);
    if (!single && g[group].length) {
      const u = m[group + "User"],
        key = m[group + "Key"],
        method = m[group + "Method"];
      verify(
        !u || /^[a-z_][\w.-]*[$]?$/i.test(u),
        "Check the SSH user and port.",
        title + " · ",
      );
      verify(
        !key || (path(key) && !/[{}\s]/.test(key)),
        "Use an absolute SSH key path without spaces.",
        title + " · ",
      );
      verify(
        !method || method === "su" || method === "sudo",
        "Use sudo or su.",
        title + " · ",
      );
    }
    if (!single && g[group].length && m[group + "Port"])
      verify(port(m[group + "Port"]), "Invalid SSH port.", title + " · ");
    if (unique(group) || service.includes(group))
      verify(g[group].length > 0, "Add at least one host.", title + " · ");
    if (unique(group))
      verify(g[group].length === 1, "Specify one host.", title + " · ");
    for (const [i, r] of g[group].entries()) {
      const prefix = title + " " + (i + 1) + " · ",
        name = r.host.toLowerCase();
      verify(
        fqdn(name) && (!core || name.split(".").every((x) => !/^\d/.test(x))),
        "Use a FQDN. Core labels cannot start with digits.",
        prefix,
      );
      verify(
        !local.has(name) && (!core || !raft.has(name)),
        "Duplicate host in this role or core cluster.",
        prefix,
      );
      local.add(name);
      if (core) raft.add(name);
      const addr = r.ip;
      verify(
        (!m.etc && !addr) || ip(addr),
        "Enter a valid host IP address.",
        prefix,
      );
      if (r.sshPort && !single)
        verify(port(r.sshPort), "Invalid SSH port.", prefix);
      const signature = [
        r.host,
        addr,
        single
          ? ""
          : r.sshPort || m[group + "Port"] || m["port"] || m.globalPort || "22",
      ].join("|");
      verify(
        !seen.has(name) || seen.get(name) === signature,
        "Use the same FQDN, IP and SSH port for shared hosts.",
        prefix,
      );
      seen.set(name, signature);
      if (addr && ip(addr)) {
        const key = addr.includes(":")
          ? new URL("http://[" + addr + "]/").hostname
          : addr;
        verify(
          !addresses.has(key) || addresses.get(key) === name,
          "Different hosts must have unique IPs.",
          prefix,
        );
        addresses.set(key, name);
      }
      if (!single && core && (r.raft_node_addr || r.raft_node_listen))
        verify(
          endpoint(r.raft_node_addr) && endpoint(r.raft_node_listen, true),
          "Enter both Raft endpoints as FQDN:port and IP:port.",
          prefix,
        );
      if (group === "storage") {
        const ids = [r.shard, r.replica, r.keeper];
        if (!m.demo && ids.every((v) => !v)) continue;
        verify(
          ids.every((v) => !v || v === "0" || positive(v)) &&
            +r.shard > 0 === +r.replica > 0 &&
            (+r.shard > 0 || +r.keeper > 0),
          "Check shard, replica and Keeper IDs.",
          prefix,
        );
        if (+r.shard) {
          const pair = r.shard + "/" + r.replica;
          verify(!pairs.has(pair), "Duplicate shard and replica pair.", prefix);
          pairs.add(pair);
        }
        if (+r.keeper) {
          verify(!keepers.has(r.keeper), "Duplicate Keeper ID.", prefix);
          keepers.add(r.keeper);
        }
      }
    }
  }
  if (!single && m.demo) {
    verify(pairs.size, "Include at least one data node.");
    verify(
      keepers.size > 0 && keepers.size % 2 === 1,
      "This demo profile needs an odd number of Keepers.",
    );
  }
  return errors;
}

export function bulkHosts(group: string, text: string, start: number) {
  const storage = group === "storage";
  return text
    .trim()
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .map((line, i) => {
      const values = line
        .trim()
        .split(/[\s,;]+/)
        .map((x) => (x === "-" ? "" : x));
      if (values.length > (storage ? 6 : 3)) throw Error();
      const [host, ip = "", sshPort = "", shard, replica, keeper] = values;
      return {
        ...inventoryRow(group, start + i),
        host,
        ip,
        sshPort,
        ...(storage && values.length > 3
          ? { shard: shard || "", replica: replica || "", keeper: keeper || "" }
          : {}),
      };
    });
}

// Fail closed on settings the editor cannot represent instead of dropping them.
type Dict = Record<string, unknown>;
function map(value: unknown, keys?: string[]): Dict {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    (keys && Object.keys(value).some((key) => !keys.includes(key)))
  )
    throw Error();
  return value as Dict;
}
function str(value: unknown, def = "") {
  if (value === undefined) return def;
  if (typeof value === "number" && Number.isSafeInteger(value))
    return String(value);
  if (typeof value !== "string" || /[\r\n\0]/.test(value)) throw Error();
  return value;
}
function flag(value: unknown) {
  if (value !== undefined && typeof value !== "boolean") throw Error();
  return yes(value);
}
export function importInventory(data: unknown): State {
  const doc = map(data, ["all", "kuma"]);
  const all = map(map(doc.all ?? {}, ["vars"]).vars ?? {}, [
    "deploy_to_k8s",
    "need_transfer",
    "generate_etc_hosts",
    "deploy_example_services",
    "no_firewall_actions",
    "ansible_port",
  ]);
  const parent = map(doc.kuma, ["vars", "children"]);
  const children = map(parent.children);
  const shared = map(parent.vars ?? {});
  if (!children.kuma_core || flag(all.deploy_to_k8s) || flag(all.need_transfer))
    throw Error();
  const mode =
    shared.ansible_connection === "local" ||
    (!children.kuma_core_peers &&
      Object.keys(map(map(children.kuma_storage).hosts)).length === 1 &&
      service
        .concat("metrics")
        .every(
          (r) =>
            Object.keys(map(map(children["kuma_" + r]).hosts)).join() ===
            Object.keys(map(map(children.kuma_core).hosts)).join(),
        ))
      ? "single"
      : "distributed";
  const s = inventory(mode),
    { main: m, groups: g } = s;
  const single = mode === "single";
  m.demo = flag(all.deploy_example_services);
  m.etc = flag(all.generate_etc_hosts);
  m.globalPort = str(all.ansible_port);
  m.manual = flag(shared.no_firewall_actions ?? all.no_firewall_actions);
  for (const p of [""]) {
    const block = parent;
    const v = map(block.vars ?? {}, [
      "ansible_connection",
      "ansible_user",
      "ansible_become",
      "ansible_become_method",
      "ansible_ssh_private_key_file",
      "ansible_port",
    ]);
    if (!p) m.connection = str(v.ansible_connection, "ssh");
    if (
      !["ssh", "local"].includes(m.connection) ||
      (!single && str(v.ansible_connection, "ssh") !== "ssh")
    )
      throw Error();
    m[p + "user"] = str(v.ansible_user, "root");
    m[p + "key"] = str(v.ansible_ssh_private_key_file);
    m[p + "port"] = str(v.ansible_port);
    m[p + "method"] = str(v.ansible_become_method, "sudo");
    if (
      (v.ansible_become !== undefined &&
        !!flag(v.ansible_become) !== (m[p + "user"] !== "root")) ||
      !["su", "sudo"].includes(m[p + "method"])
    )
      throw Error();
    const entries = map(block.children);
    const valid = single ? ["core", "metrics", ...service] : active(m);
    for (const group of valid) g[group] = [];
    for (const [key, value] of Object.entries(entries)) {
      const group = key.slice(5);
      if (!key.startsWith("kuma_") || !roles.includes(group)) throw Error();
      const section = map(value ?? {}, ["vars", "hosts"]),
        hosts = map(section.hosts ?? {});
      if (!Object.keys(hosts).length) continue;
      if (!valid.includes(group)) throw Error();
      const overrides = map(section.vars ?? {}, [
        "ansible_port",
        "ansible_user",
        "ansible_become",
        "ansible_ssh_private_key_file",
        "ansible_become_method",
      ]);
      if (single && Object.keys(overrides).length) throw Error();
      m[group + "Port"] = str(overrides.ansible_port);
      m[group + "User"] = str(overrides.ansible_user);
      m[group + "Key"] = str(overrides.ansible_ssh_private_key_file);
      m[group + "Method"] = str(overrides.ansible_become_method);
      if (
        overrides.ansible_become !== undefined &&
        (!m[group + "User"] ||
          !!flag(overrides.ansible_become) !== (m[group + "User"] !== "root"))
      )
        throw Error();
      const addr = "ip";
      g[group] = Object.entries(hosts).map(([host, settings], i) => {
        const opts = map(settings ?? {}, [
          addr,
          "ansible_port",
          ...(group.startsWith("core")
            ? ["raft_node_addr", "raft_node_listen"]
            : []),
          ...(group === "storage" ? ["shard", "replica", "keeper"] : []),
        ]);
        const row = inventoryRow(group, i);
        row.host = str(host);
        row.ip = str(opts[addr]);
        row.sshPort = str(opts.ansible_port);
        for (const key of [
          "shard",
          "replica",
          "keeper",
          "raft_node_addr",
          "raft_node_listen",
        ])
          if (Object.hasOwn(row, key)) row[key] = str(opts[key]);
        return row;
      });
      if (unique(group) && g[group].length > 1) throw Error();
    }
  }
  if (single) {
    const base = g.core[0];
    if (
      !base ||
      base.sshPort ||
      service
        .concat("metrics")
        .some(
          (group) =>
            g[group].length !== 1 ||
            g[group][0].host !== base.host ||
            g[group][0].ip !== base.ip ||
            g[group][0].sshPort ||
            m[group + "Port"],
        )
    )
      throw Error();
    const r = g.storage[0];
    if ([r.shard, r.replica, r.keeper].some((v) => v !== "1")) throw Error();
  }
  for (const role of active(m))
    if (unique(role) && !g[role].length) throw Error();
  return s;
}
