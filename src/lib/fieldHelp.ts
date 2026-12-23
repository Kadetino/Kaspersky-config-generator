const hints: Record<string, string> = {
  address:
    "Enter the hostname users open in their browser, without https:// or a port.",
  port: "Browser connections use 8080 by default. Choose another port on ALT Linux.",
  lang: "Sets the initial Web Console interface language.",
  logging: "Enable diagnostic tracing when requested by support.",
  eula: "Check after reading and accepting the Web Console license agreement.",
  host: "Use the IAM hostname configured when installing the Administration Server.",
  oauth: "Port for OpenID Connect token exchange. The default is 4444.",
  proxy: "Web Console connects to the IAM proxy on port 9050 by default.",
  iamCert:
    "Local path on the console host to the IAM certificate main_certificate.pem.",
  pat: "Enter the path to initial_token.txt for OAuth registration. Never paste the token itself.",
  apiPort: "Administration Server OpenAPI listens on 13299 by default.",
  path: "Local path to klserver.cer. Copy it to the console host if the server is remote.",
  name: "Choose a unique server name for the sign-in screen.",
  ttl: "Validity of internal certificates in days. The default is 1095.",
  tls: "Use installer defaults, generate a self-signed certificate or provide a matching PEM pair.",
  domain:
    "Use the full DNS name that browsers will use for the self-signed certificate.",
  crt: "Absolute path to the PEM certificate or chain on the console host.",
  key: "Path to the matching unencrypted PEM key. Enter only the filename and path.",
  custom:
    "Leave off to create accounts automatically. Otherwise supply all five accounts in one group.",
  webConsoleAccount: "Web Console account in group:user format.",
  managementServiceAccount:
    "Privileged management service account in group:user format.",
  serviceWebConsoleAccount:
    "Web Console service identity in group:user format.",
  pluginAccount: "Product plug-in service account in group:user format.",
  natsMessageQueueAccount: "NATS message queue account in group:user format.",
  mode: "Single runs every role on one server. Distributed lets you assign hosts per role.",
  etc: "Adds inventory names and IP addresses to /etc/hosts on target machines. Leave off if DNS resolves every host.",
  demo: "Create predefined services during the first installation.",
  manual: "Skip automatic firewall changes. Open the required ports yourself.",
  connection:
    "Choose local when running the installer on the target itself, or SSH for remote access.",
  user: "Account running installation tasks. Non-root users need privilege elevation.",
  method: "Select the elevation method available to the installation user.",
  globalPort:
    "Default SSH port across the inventory. More specific settings take priority.",
  kumaPort: "Default SSH port for KUMA hosts, overriding the global port.",
  kumaKey:
    "Path to the private SSH key on the installer machine. Leave blank for the default key.",
  kumaHost:
    "Enter a fully qualified name such as node.example.org. Use the same name for shared roles.",
  ip: "IPv4 or IPv6 address of this host. Required when populating /etc/hosts.",
  sshPort:
    "Override the SSH port for this host only. Leave blank to inherit it.",
  raft_node_addr:
    "Stable FQDN:port reachable by peers. Set both Raft fields together or leave both blank.",
  raft_node_listen:
    "Local IP:port for incoming Raft connections. Set with the advertised address.",
  shard:
    "Data partition number. Replicas of the same data share this ID. Use 0 for a dedicated Keeper.",
  replica:
    "Unique replica number within this shard. Use 0 for a dedicated Keeper.",
  keeper:
    "Unique Keeper ID for replication coordination. Use 0 if this host has no Keeper.",
  "Group SSH port":
    "Override SSH for this role unless a host specifies its own port.",
  "Group user": "Override the installation account for hosts in this role.",
  "Group key path": "Use a different private key file for this role only.",
  "Group privilege elevation":
    "Enter sudo or su for this role, or leave empty to inherit.",
  "Paste hosts":
    "Paste one host per line in the indicated column order. Use a dash for omitted values.",
  Hosts: "Choose a range to edit. The download includes every page.",
};
export function fieldHelp(id: string, key: string) {
  if (id === "kcs") return "";
  if (id === "kuma" && ["port", "host", "key"].includes(key))
    key = "kuma" + key[0].toUpperCase() + key.slice(1);
  return hints[key];
}
