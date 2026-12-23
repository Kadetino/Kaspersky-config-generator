<script lang="ts">
  import { fieldHelp } from "../lib/fieldHelp";
  import Help from "./Help.svelte";
  import { inventory, bulkHosts, modes } from "../lib/inventory";
  import { onMount } from "svelte";
  import { t } from "../lib/i18n";
  import { draft } from "../lib/drafts";
  import {
    products,
    initial,
    sections,
    newRow,
    filename,
    render,
    read,
    issues,
    secrets,
    type Row,
    type Section,
    type State,
  } from "../lib/products";
  import ImportFile from "./ImportFile.svelte";
  import LivePreview from "./LivePreview.svelte";
  export let product: (typeof products)[number];
  const id = product.id;
  let state = initial(id),
    notice = "",
    failed = false,
    attempt = "",
    show = false;
  export let active: boolean;
  $: if (!active) show = false;
  let status: HTMLDivElement;
  function snapshot(s: State) {
    const main = { ...s.main };
    if (id === "kcs") for (const key of secrets) main[key] = "";
    return JSON.stringify({ ...s, main });
  }
  const size = 8;
  let offsets: Record<string, number> = {},
    bulk = "",
    paste = "",
    pasteError = false;
  let drafts: Record<string, State> = {};
  function packed(s: State) {
    if (id !== "kuma") return snapshot(s);
    return JSON.stringify({
      mode: s.main.mode,
      items: { ...drafts, [s.main.mode]: s },
    });
  }
  const storage = draft(
      "generator-" + id + "-" + product.version,
      packed(state),
    ),
    warning = storage.warning;
  onMount(() =>
    storage.restore((raw) => {
      const saved = JSON.parse(raw);
      const entries: Record<string, State> =
        id === "kuma" ? saved.items : { default: saved };
      if (id === "kuma") {
        for (const k of Object.keys(entries))
          if (!modes.includes(k)) delete entries[k];
        if (!modes.includes(saved.mode)) saved.mode = Object.keys(entries)[0];
        if (!saved.mode) return;
      } else if (
        id === "web-console" &&
        saved.groups.trusted.some((r: Row) => r.version === "legacy")
      )
        throw Error();
      for (const [mode, data] of Object.entries(entries)) {
        const sample = id === "kuma" ? inventory(mode) : initial(id);
        if (
          sample.main.mode !== data.main.mode ||
          !Object.keys(sample.main).every(
            (k) => typeof data.main[k] === "string",
          )
        )
          throw Error();
        for (const key of Object.keys(sample.groups))
          if (
            !Array.isArray(data.groups[key]) ||
            !data.groups[key].every((r) =>
              Object.keys(newRow(key)).every((k) => typeof r[k] === "string"),
            )
          )
            throw Error();
      }
      if (id === "kuma") {
        if (!modes.includes(saved.mode) || !entries[saved.mode]) throw Error();
        drafts = entries;
        state = drafts[saved.mode];
      } else state = JSON.parse(snapshot(saved));
    }),
  );
  $: storage.save(packed(state));
  function switchState(next: State) {
    if (id === "kuma") {
      drafts[state.main.mode] = state;
      drafts[next.main.mode] = next;
    }
    state = next;
    offsets = {};
    bulk = "";
    paste = "";
    pasteError = false;
    attempt = "";
    notice = "";
    failed = false;
    show = false;
  }
  function batch(group: string) {
    try {
      const list = state.groups[group].filter(
        (r) => r.host || r.ip || r.sshPort,
      );
      const incoming = bulkHosts(group, paste, list.length);
      if (!incoming.length) throw Error();
      offsets[group] = Math.floor(list.length / size) * size;
      state.groups[group] = list.concat(incoming);
      bulk = "";
      paste = "";
      pasteError = false;
      changed();
    } catch {
      pasteError = true;
    }
  }
  $: panels = sections(id, state);
  $: file = filename(id, state);
  $: preview = render(id, state);
  $: errors = attempt ? issues(id, state, $t) : [];
  function rows(panel: Section, s: State) {
    return panel.group ? s.groups[panel.group] : [s.main];
  }
  function update(row: Row, k: string, v: string) {
    if (id === "kuma" && k === "mode") {
      switchState(drafts[v] ?? inventory(v));
      return;
    }
    row[k] = v;
    changed();
  }
  function changed() {
    state = state;
    notice = "";
    failed = false;
  }
  function add(group: string) {
    const list = state.groups[group];
    offsets[group] = Math.floor(list.length / size) * size;
    list.push(newRow(group, list.length));
    changed();
  }
  function remove(group: string, index: number) {
    const list = state.groups[group];
    list.splice(index, 1);
    offsets[group] = Math.min(
      offsets[group] || 0,
      Math.floor(Math.max(0, list.length - 1) / size) * size,
    );
    changed();
  }
  function inform(key: string, error = false) {
    failed = error;
    notice = key;
    attempt = "";
    status.scrollIntoView({ block: "nearest" });
  }
  function load(raw: string) {
    try {
      const next = read(id, raw);
      switchState(next);
      show = false;
      inform("Parameters imported. Review the settings before downloading.");
    } catch {
      inform(
        "Unsupported file. Import a matching generator export without additional settings.",
        true,
      );
    }
  }
  function reset() {
    switchState(id === "kuma" ? inventory(state.main.mode) : initial(id));
    if (id !== "kuma") storage.reset();
  }
  async function exportFile(copy: boolean) {
    notice = "";
    failed = false;
    attempt = copy ? "Before copying:" : "Before downloading:";
    if (issues(id, state).length) {
      status.scrollIntoView({ block: "center" });
      return;
    }
    if (copy) {
      try {
        await navigator.clipboard.writeText(preview);
        inform(id === "kcs" ? "Copied with secrets hidden." : "Copied");
      } catch {
        inform(
          "Clipboard unavailable. Select and copy the preview text instead.",
          true,
        );
      }
      return;
    }
    const a = document.createElement("a");
    const url = URL.createObjectURL(
      new Blob([render(id, state, false) + "\n"], {
        type: id === "web-console" ? "application/json" : "application/yaml",
      }),
    );
    a.href = url;
    a.download = file;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    inform(
      id === "kcs"
        ? "Download started. The file contains plaintext credentials."
        : "Download started.",
    );
  }
</script>

<form
  class="generator"
  autocomplete="off"
  novalidate
  on:submit|preventDefault={() => exportFile(false)}
>
  <header class="page-heading">
    <h1>
      {$t(product.title)}
      <span class="version">{$t("version")} {product.version}</span>
    </h1>
    <div class="actions">
      <ImportFile filename={file} {load} fail={(msg) => inform(msg, true)} />
      <button type="button" class="secondary" on:click={reset}
        >{$t("Reset")}</button
      >
      <button class="primary" type="submit">{$t("Download")}</button>
    </div>
  </header>
  <div bind:this={status}>
    {#if $warning}<p class="notice" role="alert">{$t($warning)}</p>{/if}
    {#if notice}<p class="notice" role={failed ? "alert" : "status"}>
        {$t(notice)}
      </p>{/if}
    {#if errors.length}<div class="notice" role="alert">
        <strong>{$t(attempt)}</strong>
        <ul>
          {#each errors as error}<li>{error}</li>{/each}
        </ul>
      </div>{/if}
  </div>
  <div class="layout">
    <div class="fields">
      {#each panels as panel, i (panel.group || panel.title)}
        {@const list = rows(panel, state)}
        {@const group = panel.group || ""}
        {@const start = offsets[group] || 0}
        <section class="panel">
          <div class="panel-heading">
            <h2>
              {$t(panel.title)}{#if group && !panel.max}
                · {list.length}{/if}
            </h2>

            {#if panel.group && !panel.max}
              <div class="tools">
                {#if id === "kuma"}<button
                    type="button"
                    class="change"
                    on:click={() => {
                      bulk = bulk === group ? "" : group;
                      paste = "";
                      pasteError = false;
                    }}>{$t("Paste hosts")}</button
                  >{/if}
                <button
                  type="button"
                  class="change"
                  on:click={() => add(panel.group!)}>+ {$t("Add")}</button
                >
              </div>
            {/if}
          </div>
          <div class="panel-body">
            {#if panel.title === "Image registry"}
              <label class="check"
                ><input type="checkbox" bind:checked={show} />{$t(
                  "Show secrets in form",
                )}</label
              >
            {/if}
            {#if group && bulk === group}<div class="caption">
                {$t("Paste hosts")}<Help
                  field="Paste hosts"
                  text={fieldHelp(id, "Paste hosts")}
                />
              </div>
              <label
                >{$t(
                  "One host per line. Use - to skip a column. Blank rows are replaced.",
                )}
                <code
                  >FQDN IP SSH{group === "storage"
                    ? " shard replica keeper"
                    : ""}</code
                >
                <textarea
                  rows="6"
                  spellcheck="false"
                  bind:value={paste}
                  placeholder={"node1.example.com 192.0.2.1 22\nnode2.example.com 192.0.2.2 2222"}
                ></textarea></label
              >
              {#if pasteError}<p role="alert">
                  {$t("Check the host list and column count.")}
                </p>{/if}
              <button type="button" class="change" on:click={() => batch(group)}
                >{$t("Add hosts")}</button
              >
            {/if}
            {#if panel.extra?.length && list.length}
              <details>
                <summary>{$t("Group settings")}</summary>
                {#each panel.extra as opt}
                  <div class="field">
                    <div class="caption">
                      <label for={opt.key}>{$t(opt.label)}</label><Help
                        field={opt.label}
                        text={fieldHelp(id, opt.label)}
                      />
                    </div>
                    <input
                      id={opt.key}
                      type="text"
                      inputmode={opt.kind === "port" ? "numeric" : "text"}
                      placeholder={opt.hint}
                      bind:value={state.main[opt.key]}
                      on:input={() => (notice = "")}
                    />
                  </div>
                {/each}
              </details>
            {/if}
            {#if list.length > size}<Help
                field="Hosts"
                text={fieldHelp(id, "Hosts")}
              />
              <div class="tools">
                <button
                  type="button"
                  class="change"
                  disabled={!start}
                  on:click={() => (offsets[group] = start - size)}>←</button
                >
                <label
                  >{$t("Hosts")}<select
                    value={start}
                    on:change={(e) => (offsets[group] = +e.currentTarget.value)}
                  >
                    {#each Array(Math.ceil(list.length / size)) as _, page}
                      <option value={page * size}
                        >{page * size + 1}–{Math.min(
                          list.length,
                          (page + 1) * size,
                        )}</option
                      >
                    {/each}</select
                  ></label
                >
                <button
                  type="button"
                  class="change"
                  disabled={start + size >= list.length}
                  on:click={() => (offsets[group] = start + size)}>→</button
                >
              </div>
            {/if}
            {#each list.slice(start, start + size) as row, j}
              <div class="entry">
                {#if panel.group && state.groups[panel.group].length > (panel.min ?? 0)}
                  <div class="row-title">
                    <strong>{$t(panel.title)} · {start + j + 1}</strong>
                    <button
                      type="button"
                      class="change"
                      on:click={() => remove(panel.group!, start + j)}
                      >{$t("Remove")}</button
                    >
                  </div>
                {/if}
                {#each panel.fields.filter((field) => !field.when || field.when(row)) as field (field.key)}
                  {@const key = field.key}{@const hint = fieldHelp(
                    id,
                    key,
                  )}{@const uid =
                    id + "-" + group + "-" + (start + j) + "-" + key}
                  {#if field.kind === "check"}
                    <div class="caption">
                      <label class="check"
                        ><input
                          type="checkbox"
                          checked={!!row[key]}
                          on:change={(e) =>
                            update(
                              row,
                              key,
                              e.currentTarget.checked ? "1" : "",
                            )}
                        />{$t(field.label)}</label
                      >{#if hint}<Help field={field.label} text={hint} />{/if}
                    </div>
                  {:else if field.options}
                    <div class="field">
                      <div class="caption">
                        <label for={uid}>{$t(field.label)}</label
                        >{#if hint}<Help field={field.label} text={hint} />{/if}
                      </div>
                      <select
                        id={uid}
                        value={row[key]}
                        on:change={(e) =>
                          update(row, key, e.currentTarget.value)}
                      >
                        {#each field.options as option}<option value={option[0]}
                            >{$t(option[1])}</option
                          >{/each}
                      </select>
                    </div>
                  {:else}
                    <div class="field">
                      <div class="caption">
                        <label for={uid}>{$t(field.label)}</label
                        >{#if hint}<Help field={field.label} text={hint} />{/if}
                      </div>
                      <input
                        id={uid}
                        type={field.kind === "secret" && !show
                          ? "password"
                          : "text"}
                        inputmode={field.kind === "port" || field.kind === "id"
                          ? "numeric"
                          : "text"}
                        autocomplete={field.kind === "secret"
                          ? "new-password"
                          : "off"}
                        spellcheck="false"
                        placeholder={field.hint}
                        value={row[key]}
                        on:input={(e) =>
                          update(row, key, e.currentTarget.value)}
                      />
                    </div>
                  {/if}
                {/each}
              </div>
            {/each}
          </div>
        </section>
      {/each}
    </div>
    <LivePreview
      content={preview}
      filename={file}
      label={file}
      copyLabel={id === "kcs" ? "Copy masked" : "Copy"}
      onCopy={() => exportFile(true)}
    />
  </div>
</form>

<style>
  .tools {
    display: flex;
    align-items: center;
    gap: 7px;
    flex-wrap: wrap;
  }
  summary {
    cursor: pointer;
    color: var(--text-soft);
    font-size: 13px;
    padding-block: 4px;
  }
  textarea {
    font: 13px/1.5 monospace;
    padding: 10px;
    border: 1px solid var(--border-strong);
    background: var(--surface);
    color: var(--text);
    border-radius: 6px;
    resize: vertical;
    min-width: 0;
    width: 100%;
  }
  button:disabled {
    opacity: 0.5;
  }
  code {
    font-size: 12px;
    overflow-wrap: anywhere;
  }

  @media (min-width: 1051px) and (min-height: 690px) {
    .layout > :global(.preview) {
      position: sticky;
      top: 20px;
      max-height: calc(100dvh - 40px);
    }
  }
  .panel-heading,
  .row-title {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
  }
  .entry {
    display: grid;
    min-width: 0;
    gap: 13px;
  }
  .entry + .entry {
    padding-top: 16px;
    border-top: 1px solid var(--border);
  }
  .row-title,
  .change {
    font-size: 13px;
  }
  .change {
    font-weight: 550;
    color: var(--text);
    border-radius: 6px;
    background: var(--accent-soft);
    padding: 7px 10px;
    text-decoration: none;
    border: none;
  }
  .change:hover {
    background: var(--accent);
    color: var(--accent-contrast);
  }

  .fields,
  .panel-body {
    min-width: 0;
  }
  label {
    overflow-wrap: anywhere;
  }
</style>
