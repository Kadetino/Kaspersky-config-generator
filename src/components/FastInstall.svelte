<script lang="ts">
  import { t } from "../lib/i18n";
  import { onMount } from "svelte";
  import { draft } from "../lib/drafts";
  import ImportFile from "./ImportFile.svelte";
  import Help from "./Help.svelte";
  import LivePreview from "./LivePreview.svelte";
  const helpText: Record<string, string> = {
    klserver_db:
      "Administration Server database. Defaults to KAV and must differ from the IAM database.",
    kliam_db:
      "IAM database. Defaults to KAV_IAM and must differ from the Administration Server database.",
    klserver_dbuser:
      "Database login for the Administration Server. Defaults to klserver.",
    kliam_dbuser: "Database login for IAM. Defaults to kliam.",
    klserver_address:
      "Enter the server FQDN or hostname. Leave blank for automatic detection. Avoid localhost and localhost.localdomain.",
    kliam_address:
      "Enter the IAM server FQDN or hostname. Leave blank to detect the installation host automatically.",
    display_name:
      "Friendly name shown on the Administration Server sign-in screen. This does not change the hostname.",
    sys_group_kladmin:
      "Linux security group for service accounts. Defaults to kladmins.",
    sys_user_klserver:
      "Linux account that runs the Administration Server service. Defaults to klsrvuser.",
    sys_user_kliam: "Linux account that runs IAM. Defaults to kliamuser.",
    sys_user_svc:
      "Linux account for the remaining services. Defaults to klsvcuser.",
  };
  const agreements = [
    ["server_eula_accepted", "Administration Server EULA"],
    ["nwc_eula_accepted", "Web Console EULA"],
    ["pp_accepted", "privacy policy"],
  ];
  const groups = [
    {
      title: "Administration Server",
      fields: [
        ["klserver_db", "Database name", "KAV"],
        ["klserver_dbuser", "Database user", "klserver"],
        ["klserver_address", "Server address", ""],
        ["display_name", "Display name", ""],
      ],
    },
    {
      title: "Identity and Access Management (IAM)",
      fields: [
        ["kliam_db", "Database name", "KAV_IAM"],
        ["kliam_dbuser", "Database user", "kliam"],
        ["kliam_address", "IAM hostname or FQDN", ""],
      ],
    },
    {
      title: "Linux service accounts",
      fields: [
        ["sys_group_kladmin", "Security group", "kladmins"],
        ["sys_user_klserver", "Administration Server user", "klsrvuser"],
        ["sys_user_kliam", "IAM user", "kliamuser"],
        ["sys_user_svc", "Other services user", "klsvcuser"],
      ],
    },
  ];
  const fields = groups.flatMap((g) => g.fields);
  function defaults(): Record<string, string> {
    return {
      dbms_type: "Postgres",
      nwc_port: "8080",
      netsize: "M",
      ...Object.fromEntries(fields.map(([key, , value]) => [key, value])),
    };
  }
  let values = defaults(),
    accepted: Record<string, boolean> = {},
    notice = "";
  const storage = draft("fast", JSON.stringify({ values, accepted }));
  const warning = storage.warning;
  const agreementKeys = agreements.map(([key]) => key);
  function validate(next: Record<string, string>) {
    if (!["MySQL", "MariaDB", "Postgres"].includes(next.dbms_type))
      throw new Error("Unsupported database engine.");
    if (!["S", "M", "L", "XL"].includes(next.netsize))
      throw new Error("Network size must be S, M, L or XL.");
  }
  onMount(() =>
    storage.restore((raw) => {
      const saved = JSON.parse(raw);
      const next = defaults();
      for (const key of Object.keys(next)) {
        const value = saved.values[key];
        if (typeof value !== "string" || /[\r\n]/.test(value))
          throw new Error();
        next[key] = value;
      }
      validate(next);
      const flags: Record<string, boolean> = {};
      for (const key of agreementKeys)
        if (saved.accepted[key] === true) flags[key] = true;
      values = next;
      accepted = flags;
    }),
  );
  $: storage.save(JSON.stringify({ values, accepted }));
  function fail(message: string) {
    action = "";
    notice = "Import failed. " + message;
  }
  function load(text: string) {
    action = "";
    const next = defaults(),
      flags: Record<string, boolean> = {};
    for (const key of [...fields.map(([key]) => key), "nwc_port"])
      next[key] = "";
    const seen = new Set<string>();
    for (const [index, line] of text.split(/\r\n?|\n/).entries()) {
      const row = line.trim();
      if (!row || row.startsWith("#")) continue;
      const match = /^klfi_([a-z_]+)\s*=(.*)$/.exec(row);
      if (!match || row.includes("\0"))
        throw new Error("Invalid parameter on line " + (index + 1) + ".");
      const key = match[1],
        value = match[2].trim();
      if (seen.has(key))
        throw new Error("Duplicate parameter on line " + (index + 1) + ".");
      seen.add(key);
      if (agreementKeys.includes(key)) {
        if (!["Y", "N"].includes(value))
          throw new Error("Expected Y or N on line " + (index + 1) + ".");
        flags[key] = value === "Y";
      } else if (Object.hasOwn(next, key)) next[key] = value;
      else
        throw new Error("Unsupported parameter on line " + (index + 1) + ".");
    }
    if (!seen.size)
      throw new Error("Choose a params.txt file with active klfi_ parameters.");
    validate(next);
    values = next;
    accepted = flags;
    notice = "Parameters imported. Review the settings before downloading.";
  }
  function section(
    title: string,
    keys: string[],
    data: Record<string, string>,
  ) {
    const lines = keys
      .filter((key) => data[key].trim())
      .map((key) => "klfi_" + key + "=" + data[key].trim());
    return lines.length ? ["# " + title, ...lines].join("\n") : "";
  }
  $: preview = [
    [
      "# Agreements",
      ...agreements.map(
        ([key]) => "klfi_" + key + "=" + (accepted[key] ? "Y" : "N"),
      ),
    ].join("\n"),
    section(
      "Installation settings",
      ["dbms_type", "nwc_port", "netsize"],
      values,
    ),
    ...groups.map((group) =>
      section(
        group.title,
        group.fields.map(([key]) => key),
        values,
      ),
    ),
  ]
    .filter(Boolean)
    .join("\n\n");
  $: port = values.nwc_port.trim();
  let action = "";
  $: issues = [
    ...agreements
      .filter(([key]) => !accepted[key])
      .map(([, label]) => "Review and accept the " + label + "."),
    ...(port && (!/^\d+$/.test(port) || +port < 1 || +port > 65535)
      ? ["Use a Web Console port from 1 to 65535."]
      : []),
    ...((values.klserver_db.trim() || "KAV") ===
    (values.kliam_db.trim() || "KAV_IAM")
      ? ["Use different database names for the Administration Server and IAM."]
      : []),
  ];
  function ready(operation: string) {
    notice = "";
    action = issues.length ? operation : "";
    return !issues.length;
  }
  function download() {
    if (!ready("downloading")) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([preview + "\n"], { type: "text/plain;charset=utf-8" }),
    );
    a.download = "params.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    notice = "Download started.";
  }
  async function copy() {
    if (!ready("copying")) return;
    try {
      await navigator.clipboard.writeText(preview + "\n");
      notice = "Copied";
    } catch {
      notice = "Clipboard unavailable. Select and copy the preview text instead.";
    }
  }
</script>

<form
  class="generator"
  autocomplete="off"
  on:input={() => (notice = "")}
  on:submit|preventDefault={download}
>
  <header class="page-heading">
    <h1>{$t("KSC Linux fast_install config")} <span class="version">{$t("version")} 17</span></h1>
    <div class="actions">
      <ImportFile filename="params.txt" {load} {fail} />
      <button
        type="button"
        class="secondary"
        on:click={() => {
          action = "";
          storage.reset();
          values = defaults();
          accepted = {};
          notice = "";
        }}>{$t("Reset")}</button
      >
      <button class="primary" type="submit">{$t("Download")}</button>
    </div>
  </header>
  {#if $warning}<p class="notice" role="alert">{$t($warning)}</p>{/if}

  {#if notice}<p
      class="notice"
      role={notice.startsWith("Import failed") ||
      notice.startsWith("Clipboard unavailable")
        ? "alert"
        : "status"}
    >
      {$t(notice)}
    </p>{/if}
  {#if action && issues.length}
    <div class="notice" role="alert">
      <strong>{$t("Before " + action + ":")}</strong>
      <ul>
        {#each issues as issue}<li>{$t(issue)}</li>{/each}
      </ul>
    </div>
  {/if}
  <div class="layout">
    <div class="fields">
      <section class="panel">
        <div class="panel-heading"><h2>{$t("Agreements")}</h2></div>
        <div class="panel-body">
          {#each agreements as [key, label]}<div class="check">
              <input
                id={"FastInstall1" + key}
                type="checkbox"
                bind:checked={accepted[key]}
              /><label for={"FastInstall1" + key}
                >{$t("Accept the " + label)}</label
              ><Help
                field="Accept the {label}"
                text={"Required for unattended setup. Check only after reviewing the " +
                  label +
                  "."}
              />
            </div>{/each}
        </div>
      </section>
      <section class="panel">
        <div class="panel-heading"><h2>{$t("Installation settings")}</h2></div>
        <div class="panel-body">
          <div class="pair">
            <div class="field">
              <div class="caption">
                <label for="FastInstall2">{$t("Database engine")}</label><Help
                  field="Database engine"
                  text={"The script installs the selected database engine from the operating system repositories. Ensure a supported version is available."}
                />
              </div>
              <select id="FastInstall2" bind:value={values.dbms_type}
                ><option>Postgres</option><option>MySQL</option><option
                  >MariaDB</option
                ></select
              >
            </div>
            <div class="field">
              <div class="caption">
                <label for="FastInstall3">{$t("Web Console port")}</label><Help
                  field="Web Console port"
                  text={"Web Console listening port. Use an available port from 1 to 65535. Blank uses 8080."}
                />
              </div>
              <input
                id="FastInstall3"
                inputmode="numeric"
                placeholder="8080"
                bind:value={values.nwc_port}
              />
            </div>
          </div>
          <div class="field">
            <div class="caption">
              <label for="FastInstall4">{$t("Managed devices")}</label><Help
                field="Managed devices"
                text={"Choose the expected device count for server sizing. The default is M (1,001–10,000 devices)."}
              />
            </div>
            <select id="FastInstall4" bind:value={values.netsize}>
              <option value="S">S · 1–1,000</option><option value="M"
                >M · 1,001–10,000</option
              ><option value="L">L · 10,001–30,000</option><option value="XL"
                >XL · 30,000–50,000</option
              >
            </select>
          </div>
        </div>
      </section>
      {#each groups as group}
        <section class="panel">
          <div class="panel-heading"><h2>{$t(group.title)}</h2></div>
          <div class="panel-body">
            <div class="pair">
              {#each group.fields as [key, label, value]}<div class="field">
                  <div class="caption">
                    <label for={"FastInstall5" + key}>{$t(label)}</label><Help
                      field={label}
                      text={helpText[key]}
                    />
                  </div>
                  <input
                    id={"FastInstall5" + key}
                    name={"klfi_" + key}
                    spellcheck="false"
                    placeholder={value ||
                      $t(key.endsWith("address") ? "Auto-detect" : "Optional")}
                    bind:value={values[key]}
                  />
                </div>{/each}
            </div>
          </div>
        </section>
      {/each}
    </div>
    <LivePreview
      content={preview}
      filename="params.txt"
      label="params.txt preview"
      copyLabel="Copy"
      onCopy={copy}
    />
  </div>
</form>
