import assert from "node:assert/strict";
import {
  configIssues,
  emptyUnattendedConfig,
  readUnattendedConfig,
  requiresDbCertificate,
  serializeConfig,
  sslModes,
  tlsServices,
} from "../src/lib/unattended-config.ts";

const config = emptyUnattendedConfig();
assert.ok(configIssues(config).length > 0);
assert.equal(config.eulaAccepted, false);
assert.equal(config.privacyPolicyAccepted, false);
assert.equal(config.ksnAgreementAccepted, false);
assert.deepEqual(sslModes.filter(requiresDbCertificate), [
  "require",
  "verify-ca",
  "verify-full",
]);

config.eulaAccepted = true;
config.privacyPolicyAccepted = true;
Object.assign(config.database, {
  host: "db.example.com",
  dbname: "vm",
  dbschema: "public",
  dbuser: "test",
  dbpassword: 'fake "database" password',
  dbssl: { mode: "verify-full" },
});
config.ksc.apiurl = "https://ksc.example.com";
config.ksc.iamproxyurl = "https://iam.example.com";
config.ksc.users.worker = {
  username: "test-worker",
  password: "fake worker password",
};
config.ksc.users.scanner = {
  username: "test-scanner",
  password: "fake scanner password",
};
config.database.dbssl.certpath = "/tmp/test-ca.pem";

assert.deepEqual(configIssues(config), []);
assert.equal(config.tls.certificates, "generate");
assert.deepEqual(JSON.parse(serializeConfig(config)).tls, {
  certificates: "generate",
});
assert.equal(
  readUnattendedConfig(
    serializeConfig(config).replace(
      '"ksnAgreementAccepted": false',
      '"ksnAggreementAccepted": true',
    ),
  ).ksnAgreementAccepted,
  true,
);
config.database.dbssl.certpath = "";
assert.match(
  configIssues(config).join(" "),
  /SSL certificate path is required/,
);
config.database.dbssl.certpath = "/tmp/test-ca.pem";
assert.equal(
  serializeConfig(readUnattendedConfig(serializeConfig(config))),
  serializeConfig(config),
);
const preview = JSON.parse(serializeConfig(config, true));
assert.equal(preview.database.dbpassword, "[hidden]");
assert.equal(preview.ksc.users.worker.password, "[hidden]");
assert.equal(preview.ksc.users.scanner.password, "[hidden]");
assert.notEqual(config.ksc.users.scanner.password, "[hidden]");
assert.throws(() => readUnattendedConfig('{"extra":true}'), /field names/);
assert.throws(
  () => readUnattendedConfig(JSON.stringify({ ...config, extra: true })),
  /field names/,
);
assert.deepEqual(preview.proxy, { enabled: false });
config.proxy = {
  enabled: true,
  host: "proxy.example.com",
  port: 3128,
  login: undefined,
  password: undefined,
};
assert.deepEqual(configIssues(config), []);
assert.equal(JSON.parse(serializeConfig(config)).proxy.login, undefined);
config.proxy.password = "fake proxy password";
assert.match(configIssues(config).join(" "), /Enter both proxy credentials/);
config.proxy.login = "test-proxy";
assert.deepEqual(configIssues(config), []);
assert.deepEqual(JSON.parse(serializeConfig(config)).proxy, {
  enabled: true,
  host: "proxy.example.com",
  port: 3128,
  login: "test-proxy",
  password: "fake proxy password",
});
assert.equal(
  JSON.parse(serializeConfig(config, true)).proxy.password,
  "[hidden]",
);
assert.equal(
  serializeConfig(readUnattendedConfig(serializeConfig(config))),
  serializeConfig(config),
);
config.proxy.enabled = false;
assert.deepEqual(JSON.parse(serializeConfig(config)).proxy, { enabled: false });
assert.throws(
  () =>
    readUnattendedConfig(
      JSON.stringify({
        ...config,
        tls: { certificates: "existing", existing: {} },
      }),
    ),
  /field names or value types/,
);
config.tls.certificates = "existing";
assert.match(
  configIssues(config).join(" "),
  /Corporate CA certificate chain path is required/,
);
config.tls.existing.services.ca.certpath = "/test/chain.pem";
for (const { key } of tlsServices) {
  config.tls.existing.services[key].certpath = `/test/${key}.crt`;
  config.tls.existing.services[key].keypath = `/test/${key}.key`;
}
assert.deepEqual(configIssues(config), []);
assert.equal(
  serializeConfig(readUnattendedConfig(serializeConfig(config))),
  serializeConfig(config),
);
config.tls.existing.type = "selfsigned";
assert.deepEqual(configIssues(config), []);
assert.equal(
  JSON.parse(serializeConfig(config)).tls.existing.services.ca,
  undefined,
);
assert.equal(
  serializeConfig(readUnattendedConfig(serializeConfig(config))),
  serializeConfig(config),
);
config.database.dbssl.mode = "disable";
assert.equal(
  JSON.parse(serializeConfig(config)).database.dbssl.certpath,
  undefined,
);
assert.throws(
  () =>
    readUnattendedConfig(
      JSON.stringify({
        ...config,
        database: { ...config.database, port: "5432" },
      }),
    ),
  /value types/,
);
config.database.port = undefined;
config.ksc.apiurl = "http://ksc.example.com";
assert.deepEqual(configIssues(config), [
  "Database port must be an integer from 1 to 65535.",
  "KSC API URL must be an HTTPS URL without embedded credentials.",
]);
console.log(
  "Unattended JSON checks passed: round-trip, redaction, schema, and validation.",
);
