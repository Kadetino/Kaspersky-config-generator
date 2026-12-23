import { inventory } from "../src/lib/inventory.ts";
import assert from "node:assert/strict";
import { parse } from "yaml";
import {
  initial,
  newRow,
  issues,
  render,
  read,
  secrets,
  filename,
} from "../src/lib/products.ts";

function verifyExport(id, s) {
  assert.deepEqual(issues(id, s), []);
  const data = render(id, s, false);
  assert.equal(render(id, read(id, data), false), data);
  return id === "web-console" ? JSON.parse(data) : parse(data);
}
function reject(id, s, fn, pattern) {
  const copy = structuredClone(s);
  fn(copy);
  assert.match(issues(id, copy).join("\n"), pattern);
}
for (const id of ["web-console", "kuma", "kcs"])
  assert.ok(issues(id, initial(id)).length);

const wc = initial("web-console");
Object.assign(wc.main, {
  address: "console.example.com",
  lang: "1049",
  tls: "custom",
  crt: "/opt/console.crt",
  key: "/opt/console.key",
  eula: "1",
});
wc.groups.trusted[0].host = "iam.example.org";
wc.groups.trusted.push({
  ...newRow("trusted", 1),
  host: "ksc2.example.com",
  apiPort: "13300",
  path: "/opt/server2.cer",
});
const w = verifyExport("web-console", wc);
assert.equal(w.defaultLangId, 1049);
assert.equal(w.port, 8080);
assert.equal(w.acceptEula, true);
assert.equal(w.webConsoleAddress, "console.example.com");
assert.equal(w.address, undefined);
assert.equal(w.internalCertsTTLDays, 1095);
assert.deepEqual(w.trusted["KSC Server"], {
  iamHost: "iam.example.org",
  iamProxyPort: 9050,
  iamOAuthPort: 4444,
  iamCertPath: "/var/opt/kaspersky/klnagent_srv/iam/main_certificate.pem",
  iamPATPath: "/var/opt/kaspersky/klnagent_srv/iam/initial_token.txt",
  kscPort: 13299,
  kscCertPath: "/var/opt/kaspersky/klnagent_srv/1093/cert/klserver.cer",
});
assert.equal(w.trusted["KSC Server 2"].iamHost, "ksc2.example.com");
reject(
  "web-console",
  wc,
  (x) => (x.groups.trusted[1].name = "KSC Server"),
  /unique/,
);
reject("web-console", wc, (x) => (x.groups.trusted[0].pat = ""), /IAM/);
reject("web-console", wc, (x) => (x.main.custom = "1"), /five/);
wc.main.custom = "1";
for (const k in wc.main) if (k.endsWith("Account")) wc.main[k] = "group:" + k;
assert.equal(
  verifyExport("web-console", wc).pluginAccount,
  "group:pluginAccount",
);
reject("web-console", wc, (x) => (x.main.eula = ""), /EULA/);
reject("web-console", wc, (x) => (x.main.key = ""), /paths/);
reject("web-console", wc, (x) => (x.main.port = "65536"), /65535/);
wc.main.tls = "self";
wc.main.domain = "console.example.com";
assert.equal(verifyExport("web-console", wc).certPath, undefined);

const single = initial("kuma");
single.groups.core[0].host = "all.example.org";
single.main.demo = "1";
const one = verifyExport("kuma", single);
assert.equal(filename("kuma", single), "single.inventory.yml");
assert.equal(one.all.vars.deploy_example_services, true);
assert.equal(one.kuma.vars.ansible_become, undefined);
for (const role of ["core", "collector", "correlator", "storage", "metrics"])
  assert.deepEqual(Object.keys(one.kuma.children["kuma_" + role].hosts), [
    "all.example.org",
  ]);
assert.deepEqual(one.kuma.children.kuma_storage.hosts["all.example.org"], {
  shard: 1,
  replica: 1,
  keeper: 1,
});
reject(
  "kuma",
  single,
  (x) => (x.groups.core[0].host = "core.42.example"),
  /FQDN/,
);
reject("kuma", single, (x) => (x.main.etc = "1"), /IP address/);
reject(
  "kuma",
  single,
  (x) => Object.assign(x.main, { connection: "ssh", port: "0" }),
  /SSH/,
);
reject(
  "kuma",
  single,
  (x) => (x.groups.core[0].ip = "256.0.1.1"),
  /IP address/,
);

// KUMA 4.6 distributed topology: two shards with two replicas each, three dedicated Keepers.
const multi = inventory("distributed");
Object.assign(multi.main, {
  mode: "distributed",
  etc: "1",
  demo: "1",
  user: "ops",
  port: "2222",
  key: "/home/ops/.ssh/id_rsa",
});
let index = 0;
function host(role, extra = {}) {
  index++;
  return {
    ...newRow(role),
    host: role.replaceAll("_", "-") + index + ".example.org",
    ip: "192.0.2." + index,
    ...extra,
  };
}
const g = multi.groups;
g.core = [host("core")];
g.metrics = [host("metrics")];
g.core_peers = [host("core_peers"), host("core_peers")];
g.collector = [
  host("collector", { sshPort: "2223" }),
  host("collector", { ip: "2001:db8::1" }),
];
g.correlator = [host("correlator")];
g.storage = [
  [1, 1, 0],
  [1, 2, 0],
  [2, 1, 0],
  [2, 2, 0],
  [0, 0, 1],
  [0, 0, 2],
  [0, 0, 3],
].map(([shard, replica, keeper]) =>
  host("storage", {
    shard: String(shard),
    replica: String(replica),
    keeper: String(keeper),
  }),
);
const d = verifyExport("kuma", multi);
assert.equal(filename("kuma", multi), "distributed.inventory.yml");
assert.equal(d.all.vars.deploy_to_k8s, false);
assert.equal(d.kuma.vars.ansible_become, true);
assert.equal(d.kuma.vars.ansible_become_method, "sudo");
assert.equal(d.kuma.vars.ansible_port, 2222);
assert.equal(
  d.kuma.children.kuma_collector.hosts[g.collector[0].host].ansible_port,
  2223,
);
assert.equal(Object.keys(d.kuma.children.kuma_metrics.hosts).length, 1);
assert.equal(Object.keys(d.kuma.children.kuma_core_peers.hosts).length, 2);
assert.equal(Object.keys(d.kuma.children.kuma_storage.hosts).length, 7);
assert.equal(d.kuma.children.kuma_storage.hosts[g.storage[5].host].keeper, 2);
reject("kuma", multi, (x) => x.groups.core_peers.pop(), /even number/);
reject(
  "kuma",
  multi,
  (x) => (x.groups.core_peers[1].host = g.core[0].host),
  /Duplicate host/,
);
reject(
  "kuma",
  multi,
  (x) => (x.groups.storage[1].replica = "1"),
  /Duplicate shard/,
);
reject(
  "kuma",
  multi,
  (x) => (x.groups.storage[5].keeper = "1"),
  /Duplicate Keeper/,
);
reject("kuma", multi, (x) => (x.groups.storage[2].shard = "0"), /Check shard/);
reject("kuma", multi, (x) => x.groups.storage.pop(), /odd number/);
reject(
  "kuma",
  multi,
  (x) => (x.groups.collector[0].ip = g.core[0].ip),
  /unique IPs/,
);
reject(
  "kuma",
  multi,
  (x) => (x.groups.collector[0].sshPort = "70000"),
  /Invalid SSH/,
);
reject(
  "kuma",
  multi,
  (x) => (x.groups.correlator[0].host = g.core[0].host),
  /shared hosts/,
);
assert.throws(() => read("kuma", render("kuma", multi) + "\nunknown: true"));
assert.throws(() =>
  read(
    "kuma",
    render("kuma", multi).replace(
      "deploy_to_k8s: false",
      "deploy_to_k8s: true",
    ),
  ),
);

const kcs = initial("kcs");
Object.assign(kcs.main, {
  domain: "kcs.example.com",
  username: "registry-user",
  namespaces: "nginx, second",
  storage: "managed-csi",
});
for (const key of secrets) kcs.main[key] = "sensitive: # " + key + ' "привет"';
const chart = verifyExport("kcs", kcs);
assert.equal(chart.secret.infracreds.envs.APP_SECRET, kcs.main.APP_SECRET);
assert.equal(chart.pullSecret["kcs-pullsecret"].password, kcs.main.password);
assert.equal(chart.ingressController.kcs.ingressClass, "nginx");
assert.deepEqual(chart.default.networkPolicies.ingressControllerNamespaces, [
  "nginx",
  "second",
]);
assert.ok(!render("kcs", kcs).includes("sensitive"));
assert.equal(read("kcs", render("kcs", kcs)).main.APP_SECRET, "");
reject("kcs", kcs, (x) => (x.main.APP_SECRET = ""), /APP_SECRET/);
reject("kcs", kcs, (x) => (x.main.namespaces = "BAD_name"), /namespaces/);
assert.throws(() => read("kcs", render("kcs", kcs) + "\nsecret: {}"));
console.log("Web Console, KUMA single/distributed and KCS checks passed.");
assert.throws(() =>
  read(
    "web-console",
    JSON.stringify({
      ...w,
      trusted: {
        legacy: {
          kscHost: "old.example.org",
          kscPort: 13299,
          kscCertPath: "/old.cer",
        },
      },
    }),
  ),
);
for (const mode of ["expand", "k0s"]) assert.throws(() => inventory(mode));
assert.throws(() =>
  read("kuma", "kuma:\n  children:\n    kuma_collector:\n      hosts: {}"),
);
assert.throws(() => read("kuma", render("kuma", multi) + "\nkuma_k0s: {}"));
assert.equal(
  one.kuma.children.kuma_core.hosts["all.example.org"].raft_node_addr,
  "",
);
assert.equal("airgap" in d.all.vars, false);
assert.equal("low_resources" in d.all.vars, false);
