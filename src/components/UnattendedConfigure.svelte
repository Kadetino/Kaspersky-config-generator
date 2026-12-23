<script lang="ts">
  import { t } from "../lib/i18n";
  import { onMount } from "svelte";
  import { draft } from "../lib/drafts";
  import ImportFile from "./ImportFile.svelte";
  import Eye from "./Eye.svelte";
  import InstallCommand from "./InstallCommand.svelte";
  import Help from "./Help.svelte";
  import LivePreview from "./LivePreview.svelte";
  import {
    configFilename,
    importVM,
    vmDraft,
    configGeneratorTitle,
    configIssues,
    emptyUnattendedConfig,
    requiresDbCertificate,
    serializeConfig,
    sslModes,
    tlsServices,
  } from "../lib/unattended-config";

  // Some browsers inject a second reveal control only after a real keystroke.
  // Keep native password masking until CSS masking support has been verified.
  let useMask = false;
  onMount(() => {
    useMask = CSS.supports("-webkit-text-security", "disc");
  });
  function protect(event: Event) {
    if ((event.currentTarget as HTMLInputElement).classList.contains("masked"))
      event.preventDefault();
  }
  export let active = true;
  const masked = () => ({
    database: false,
    proxy: false,
    worker: false,
    scanner: false,
  });
  let visible = masked();
  $: if (!active) visible = masked();
  $: if (!config.proxy.enabled) visible.proxy = false;
  const defaults = {
    host: "127.0.0.1",
    port: 5432,
    dbname: "vmdb",
    dbschema: "vmadmin",
    dbuser: "vmadmin",
    worker: "VMWorker",
    scanner: "VMScanner",
  };
  function applyDefaults(form: ReturnType<typeof emptyUnattendedConfig>) {
    const result = structuredClone(form);
    const db = result.database;
    db.port ??= defaults.port;
    for (const key of ["host", "dbname", "dbschema", "dbuser"] as const) {
      if (!db[key].trim()) db[key] = defaults[key];
    }
    for (const role of ["worker", "scanner"] as const) {
      const user = result.ksc.users[role];
      if (!user.username.trim()) user.username = defaults[role];
    }
    return result;
  }
  let config = applyDefaults(emptyUnattendedConfig());
  $: effective = applyDefaults(config);
  let showIssues = false;
  let notice = "";
  let noticeError = false;
  const storage = draft("vm", vmDraft(config));
  const warning = storage.warning;
  onMount(() =>
    storage.restore((raw) => {
      config = importVM(raw, true);
    }),
  );
  $: storage.save(vmDraft(config));
  function load(text: string) {
    config = importVM(text);
    visible = masked();
    showIssues = false;
    noticeError = false;
    notice =
      "VM configuration imported. Review the settings before downloading.";
  }
  function fail(message: string) {
    showIssues = false;
    noticeError = true;
    notice = message;
  }
  $: preview = serializeConfig(effective, true, visible);
  $: issues = configIssues(effective);

  async function copyPreview() {
    try {
      await navigator.clipboard.writeText(serializeConfig(effective, true));
      noticeError = false;
      notice = "JSON preview copied with passwords hidden.";
    } catch {
      noticeError = true;
      notice =
        "Clipboard unavailable. Select and copy the preview text instead.";
    }
  }

  function clearForm() {
    storage.reset();
    visible = masked();
    config = applyDefaults(emptyUnattendedConfig());
    showIssues = false;
    noticeError = false;
    notice = "";
  }

  function downloadConfig() {
    showIssues = true;
    noticeError = false;
    notice = "";
    if (issues.length) return;
    showIssues = false;
    const blob = new Blob([serializeConfig(effective)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = configFilename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notice = "Download started. The file contains plaintext credentials.";
  }
</script>

<form
  class="generator"
  autocomplete="off"
  on:input={() => (notice = "")}
  novalidate
  on:submit|preventDefault={downloadConfig}
>
  <header class="page-heading">
    <h1>{$t(configGeneratorTitle)} <span class="version">{$t("version")} 1.1</span></h1>
    <div class="actions">
      <ImportFile filename="vm_answers.json" {load} {fail} />
      <button type="button" class="secondary" on:click={clearForm}
        >{$t("Reset")}</button
      >
      <button type="submit" class="primary">{$t("Download")}</button>
    </div>
  </header>
  {#if $warning}<p class="notice" role="alert">{$t($warning)}</p>{/if}
  {#if notice}<p class="notice" role={noticeError ? "alert" : "status"}>
      {$t(notice)}
    </p>{/if}
  {#if showIssues && issues.length}
    <div class="notice" role="alert">
      <strong>{$t("Before downloading:")}</strong>
      <ul>
        {#each issues as issue}<li>{$t(issue)}</li>{/each}
      </ul>
    </div>
  {/if}

  <div class="layout">
    <div class="fields">
      <section class="panel" aria-labelledby="vm-config-section-1">
        <div class="panel-heading">
          <h2 id="vm-config-section-1">{$t("Agreements")}</h2>
        </div>
        <div class="panel-body">
          <div class="check">
            <input
              id="UnattendedConfigure1"
              type="checkbox"
              bind:checked={config.eulaAccepted}
            /><label for="UnattendedConfigure1">{$t("Accept the EULA")}</label
            ><Help
              field="Accept the EULA"
              text={"Accept the VM license agreement to enable unattended installation."}
            />
          </div>
          <div class="check">
            <input
              id="UnattendedConfigure2"
              type="checkbox"
              bind:checked={config.privacyPolicyAccepted}
            /><label for="UnattendedConfigure2"
              >{$t("Accept the privacy policy")}</label
            ><Help
              field="Accept the privacy policy"
              text={"Confirm that you have reviewed the VM privacy policy. Required for download."}
            />
          </div>
          <div class="check">
            <input
              id="UnattendedConfigure3"
              type="checkbox"
              bind:checked={config.ksnAgreementAccepted}
            /><label for="UnattendedConfigure3"
              >{$t("Accept the Kaspersky Security Network agreement")}</label
            ><Help
              field="Accept the Kaspersky Security Network agreement"
              text={"Choose whether to participate in Kaspersky Security Network. This agreement is optional."}
            />
          </div>
        </div>
      </section>

      <section class="panel" aria-labelledby="vm-config-section-2">
        <div class="panel-heading">
          <h2 id="vm-config-section-2">{$t("PostgreSQL database")}</h2>
        </div>
        <div class="panel-body">
          <div class="pair">
            <div class="field">
              <div class="caption">
                <label for="UnattendedConfigure4">{$t("Database host")}</label
                ><Help
                  field="Database host"
                  text={"Enter the PostgreSQL hostname or IP address without a port."}
                />
              </div>
              <input
                id="UnattendedConfigure4"
                placeholder={String(defaults.host)}
                bind:value={config.database.host}
                spellcheck="false"
              />
            </div>
            <div class="field">
              <div class="caption">
                <label for="UnattendedConfigure5">{$t("Port")}</label><Help
                  field="Port"
                  text={"Enter the PostgreSQL listening port from 1 to 65535. The default is 5432."}
                />
              </div>
              <input
                id="UnattendedConfigure5"
                type="number"
                min="1"
                max="65535"
                step="1"
                placeholder={String(defaults.port)}
                bind:value={config.database.port}
              />
            </div>
            <div class="field">
              <div class="caption">
                <label for="UnattendedConfigure6">{$t("Database name")}</label
                ><Help
                  field="Database name"
                  text={"Name of the PostgreSQL database used by VM. Enter the schema separately."}
                />
              </div>
              <input
                id="UnattendedConfigure6"
                placeholder={String(defaults.dbname)}
                bind:value={config.database.dbname}
                spellcheck="false"
              />
            </div>
            <div class="field">
              <div class="caption">
                <label for="UnattendedConfigure7">{$t("Database schema")}</label
                ><Help
                  field="Database schema"
                  text={"The namespace for VM tables inside the selected database."}
                />
              </div>
              <input
                id="UnattendedConfigure7"
                placeholder={String(defaults.dbschema)}
                bind:value={config.database.dbschema}
                spellcheck="false"
              />
            </div>
            <div class="field">
              <div class="caption">
                <label for="UnattendedConfigure8"
                  >{$t("Database username")}</label
                ><Help
                  field="Database username"
                  text={"PostgreSQL role used by VM to connect to the database."}
                />
              </div>
              <input
                id="UnattendedConfigure8"
                placeholder={String(defaults.dbuser)}
                bind:value={config.database.dbuser}
                spellcheck="false"
              />
            </div>
            <div class="field">
              <div class="caption">
                <label for="UnattendedConfigure9"
                  >{$t("Database password")}</label
                ><Help
                  field="Database password"
                  text={"Password for that PostgreSQL role. Show reveals it here and in the preview. Downloads always include it."}
                />
              </div>
              <div class="password-control">
                <input
                  id="UnattendedConfigure9"
                  {...{
                    type: useMask || visible.database ? "text" : "password",
                  }}
                  class:masked={!visible.database}
                  on:copy={protect}
                  on:cut={protect}
                  on:dragstart={protect}
                  autocomplete="off"
                  autocapitalize="off"
                  autocorrect="off"
                  spellcheck="false"
                  bind:value={config.database.dbpassword}
                /><button
                  type="button"
                  aria-label={$t(
                    (visible.database ? "Hide" : "Show") + " database password",
                  )}
                  on:click={() => (visible.database = !visible.database)}
                  title={$t(
                    visible.database ? "Hide password" : "Show password",
                  )}><Eye revealed={visible.database} /></button
                >
              </div>
            </div>
          </div>
          <div class="field">
            <div class="caption">
              <label for="UnattendedConfigure10"
                >{$t("Database SSL mode")}</label
              ><Help
                field="Database SSL mode"
                text={"Select the connection security mode supported by your PostgreSQL server. Verification modes require a certificate path."}
              />
            </div>
            <select
              id="UnattendedConfigure10"
              bind:value={config.database.dbssl.mode}
            >
              <option value="">{$t("Select a mode")}</option>
              {#each sslModes as mode}<option value={mode}>{mode}</option
                >{/each}
            </select>
          </div>
          {#if requiresDbCertificate(config.database.dbssl.mode)}
            <div class="field">
              <div class="caption">
                <label for="UnattendedConfigure11"
                  >{$t("Database SSL certificate path")}</label
                ><Help
                  field="Database SSL certificate path"
                  text={"Path on the installation host to the certificate used to verify the database server."}
                />
              </div>
              <input
                id="UnattendedConfigure11"
                bind:value={config.database.dbssl.certpath}
                spellcheck="false"
                required
              />
            </div>
          {/if}
        </div>
      </section>

      <section class="panel" aria-labelledby="vm-config-section-3">
        <div class="panel-heading">
          <h2 id="vm-config-section-3">Kaspersky Security Center</h2>
        </div>
        <div class="panel-body">
          <div class="field">
            <div class="caption">
              <label for="UnattendedConfigure12">{$t("API URL")}</label><Help
                field="API URL"
                text={"Kaspersky Security Center API endpoint. Use an HTTPS URL without embedded credentials. Default port: 13299."}
              />
            </div>
            <input
              id="UnattendedConfigure12"
              type="url"
              bind:value={config.ksc.apiurl}
              placeholder="https://ksc.example.com:13299"
              spellcheck="false"
            />
          </div>
          <div class="field">
            <div class="caption">
              <label for="UnattendedConfigure13">{$t("IAM proxy URL")}</label
              ><Help
                field="IAM proxy URL"
                text={"IAM proxy endpoint for authentication. Use an HTTPS URL without embedded credentials. Default port: 9050."}
              />
            </div>
            <input
              id="UnattendedConfigure13"
              type="url"
              bind:value={config.ksc.iamproxyurl}
              placeholder="https://ksciam.example.com:9050"
              spellcheck="false"
            />
          </div>
          <div class="pair">
            <div class="field">
              <div class="caption">
                <label for="UnattendedConfigure14"
                  >{$t("Worker username")}</label
                ><Help
                  field="Worker username"
                  text={"KSC account name for the worker service."}
                />
              </div>
              <input
                id="UnattendedConfigure14"
                placeholder={String(defaults.worker)}
                bind:value={config.ksc.users.worker.username}
                spellcheck="false"
              />
            </div>
            <div class="field">
              <div class="caption">
                <label for="UnattendedConfigure15"
                  >{$t("Worker password")}</label
                ><Help
                  field="Worker password"
                  text={"Worker account password. The download includes the unmasked value."}
                />
              </div>
              <div class="password-control">
                <input
                  id="UnattendedConfigure15"
                  {...{ type: useMask || visible.worker ? "text" : "password" }}
                  class:masked={!visible.worker}
                  on:copy={protect}
                  on:cut={protect}
                  on:dragstart={protect}
                  autocomplete="off"
                  autocapitalize="off"
                  autocorrect="off"
                  spellcheck="false"
                  bind:value={config.ksc.users.worker.password}
                /><button
                  type="button"
                  aria-label={$t(
                    (visible.worker ? "Hide" : "Show") + " worker password",
                  )}
                  on:click={() => (visible.worker = !visible.worker)}
                  title={$t(visible.worker ? "Hide password" : "Show password")}
                  ><Eye revealed={visible.worker} /></button
                >
              </div>
            </div>
            <div class="field">
              <div class="caption">
                <label for="UnattendedConfigure16"
                  >{$t("Scanner username")}</label
                ><Help
                  field="Scanner username"
                  text={"KSC account name for the scanner service."}
                />
              </div>
              <input
                id="UnattendedConfigure16"
                placeholder={String(defaults.scanner)}
                bind:value={config.ksc.users.scanner.username}
                spellcheck="false"
              />
            </div>
            <div class="field">
              <div class="caption">
                <label for="UnattendedConfigure17"
                  >{$t("Scanner password")}</label
                ><Help
                  field="Scanner password"
                  text={"Scanner account password. The download includes the unmasked value."}
                />
              </div>
              <div class="password-control">
                <input
                  id="UnattendedConfigure17"
                  {...{
                    type: useMask || visible.scanner ? "text" : "password",
                  }}
                  class:masked={!visible.scanner}
                  on:copy={protect}
                  on:cut={protect}
                  on:dragstart={protect}
                  autocomplete="off"
                  autocapitalize="off"
                  autocorrect="off"
                  spellcheck="false"
                  bind:value={config.ksc.users.scanner.password}
                /><button
                  type="button"
                  aria-label={$t(
                    (visible.scanner ? "Hide" : "Show") + " scanner password",
                  )}
                  on:click={() => (visible.scanner = !visible.scanner)}
                  title={$t(
                    visible.scanner ? "Hide password" : "Show password",
                  )}><Eye revealed={visible.scanner} /></button
                >
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="panel" aria-labelledby="vm-config-section-4">
        <div class="panel-heading">
          <h2 id="vm-config-section-4">{$t("Network proxy")}</h2>
        </div>
        <div class="panel-body">
          <div class="check">
            <input
              id="UnattendedConfigure18"
              type="checkbox"
              bind:checked={config.proxy.enabled}
              on:change={(event) => {
                if (event.currentTarget.checked) config.proxy.port ??= 8080;
              }}
            /><label for="UnattendedConfigure18"
              >{$t("Use a network proxy")}</label
            ><Help
              field="Use a network proxy"
              text={"Enable this when VM must connect through a network proxy. Host and port are then required."}
            />
          </div>
          {#if config.proxy.enabled}
            <div class="pair">
              <div class="field">
                <div class="caption">
                  <label for="UnattendedConfigure19">{$t("Proxy host")}</label
                  ><Help
                    field="Proxy host"
                    text={"Hostname or IP address of the proxy server. Enter the port separately."}
                  />
                </div>
                <input
                  id="UnattendedConfigure19"
                  bind:value={config.proxy.host}
                  placeholder="proxy.example.com"
                  spellcheck="false"
                />
              </div>
              <div class="field">
                <div class="caption">
                  <label for="UnattendedConfigure20">{$t("Proxy port")}</label
                  ><Help
                    field="Proxy port"
                    text={"Proxy listening port. Enter a whole number from 1 to 65535."}
                  />
                </div>
                <input
                  id="UnattendedConfigure20"
                  type="number"
                  min="1"
                  max="65535"
                  step="1"
                  bind:value={config.proxy.port}
                />
              </div>
              <div class="field">
                <div class="caption">
                  <label for="UnattendedConfigure21"
                    >{$t("Proxy login (optional)")}</label
                  ><Help
                    field="Proxy login (optional)"
                    text={"Enter both login and password for authenticated access or leave both blank for anonymous access."}
                  />
                </div>
                <input
                  id="UnattendedConfigure21"
                  bind:value={config.proxy.login}
                  spellcheck="false"
                />
              </div>
              <div class="field">
                <div class="caption">
                  <label for="UnattendedConfigure22"
                    >{$t("Proxy password (optional)")}</label
                  ><Help
                    field="Proxy password (optional)"
                    text={"Password for the proxy login. Leave both credentials blank for anonymous access."}
                  />
                </div>
                <div class="password-control">
                  <input
                    id="UnattendedConfigure22"
                    {...{
                      type: useMask || visible.proxy ? "text" : "password",
                    }}
                    class:masked={!visible.proxy}
                    on:copy={protect}
                    on:cut={protect}
                    on:dragstart={protect}
                    autocomplete="off"
                    autocapitalize="off"
                    autocorrect="off"
                    spellcheck="false"
                    bind:value={config.proxy.password}
                  /><button
                    type="button"
                    aria-label={$t(
                      (visible.proxy ? "Hide" : "Show") + " proxy password",
                    )}
                    on:click={() => (visible.proxy = !visible.proxy)}
                    title={$t(
                      visible.proxy ? "Hide password" : "Show password",
                    )}><Eye revealed={visible.proxy} /></button
                  >
                </div>
              </div>
            </div>
          {/if}
        </div>
      </section>
      <section class="panel" aria-labelledby="vm-config-section-5">
        <div class="panel-heading">
          <h2 id="vm-config-section-5">{$t("TLS certificates")}</h2>
        </div>
        <div class="panel-body">
          <div class="field">
            <div class="caption">
              <label for="UnattendedConfigure23"
                >{$t("Certificate source")}</label
              ><Help
                field="Certificate source"
                text={"Generate certificates during setup or supply a certificate and private key for each service."}
              />
            </div>
            <select
              id="UnattendedConfigure23"
              bind:value={config.tls.certificates}
            >
              <option value="generate">{$t("Generate during setup")}</option>
              <option value="existing">{$t("Use existing certificates")}</option
              >
            </select>
          </div>
          {#if config.tls.certificates === "existing"}
            <div class="field">
              <div class="caption">
                <label for="UnattendedConfigure24"
                  >{$t("Certificate type")}</label
                ><Help
                  field="Certificate type"
                  text={"Select the issuer of the existing certificates. Corporate CA also requires a certificate chain."}
                />
              </div>
              <select
                id="UnattendedConfigure24"
                bind:value={config.tls.existing.type}
              >
                <option value="ca">{$t("Corporate CA")}</option>
                <option value="selfsigned">{$t("Self-signed")}</option>
              </select>
            </div>
            {#if config.tls.existing.type === "ca"}
              <div class="field">
                <div class="caption">
                  <label for="UnattendedConfigure25"
                    >{$t("Corporate CA certificate chain path")}</label
                  ><Help
                    field="Corporate CA certificate chain path"
                    text={"Path on the installation host to the corporate CA chain that issued the service certificates."}
                  />
                </div>
                <input
                  id="UnattendedConfigure25"
                  bind:value={config.tls.existing.services.ca.certpath}
                  spellcheck="false"
                  required
                />
              </div>
            {/if}
            {#each tlsServices as { key, label }}
              <div class="pair">
                <div class="field">
                  <div class="caption">
                    <label for={"UnattendedConfigure26" + key}
                      >{$t(label + " certificate path")}</label
                    ><Help
                      field="{label} certificate path"
                      text={"Path on the installation host to this service’s TLS certificate. It must match the private key."}
                    />
                  </div>
                  <input
                    id={"UnattendedConfigure26" + key}
                    bind:value={config.tls.existing.services[key].certpath}
                    spellcheck="false"
                    required
                  />
                </div>
                <div class="field">
                  <div class="caption">
                    <label for={"UnattendedConfigure27" + key}
                      >{$t(label + " private key path")}</label
                    ><Help
                      field="{label} private key path"
                      text={"Path on the installation host to the private key paired with this service’s certificate."}
                    />
                  </div>
                  <input
                    id={"UnattendedConfigure27" + key}
                    bind:value={config.tls.existing.services[key].keypath}
                    spellcheck="false"
                    required
                  />
                </div>
              </div>
            {/each}
          {/if}
        </div>
      </section>
    </div>

    <div class="preview-stack">
      <LivePreview
        content={preview.trimEnd()}
        filename={configFilename}
        label="JSON preview"
        copyLabel="Copy"
        onCopy={copyPreview}
      />
      <InstallCommand />
    </div>
  </div>
</form>

<style>
  .preview-stack {
    min-width: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 1rem;
  }
  input::placeholder {
    color: var(--text-soft);
    opacity: 1;
  }

  .password-control {
    position: relative;
    min-width: 0;
  }
  .password-control input:not([type="checkbox"]) {
    padding-right: 2.8rem;
  }
  .password-control input.masked {
    -webkit-text-security: disc;
  }
  .password-control input::-ms-reveal {
    display: none;
  }
  .password-control button {
    position: absolute;
    right: 4px;
    top: 50%;
    transform: translateY(-50%);
    border: none;
    background: transparent;
    color: var(--nav-text);
    padding: 7px;
    display: grid;
    place-items: center;
    border-radius: 4px;
    font-size: 12px;
    font-weight: 600;
  }
  .password-control button:hover,
  .password-control button:focus-visible {
    background: var(--accent-soft);
  }
</style>
