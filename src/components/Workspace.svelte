<script lang="ts">
  import { t, locale, languages, chooseLanguage } from "../lib/i18n";
  import { onMount } from "svelte";
  import FastInstall from "./FastInstall.svelte";
  import "./generator.css";
  import Product from "./Product.svelte";
  import { products as catalog } from "../lib/products";
  const products = catalog.filter((p) => p.id === "web-console");
  let tab = "vm";
  function syncTab() {
    if (location.hash) window.scrollTo(0, 0);
    const id = location.hash.slice(1);
    tab =
      id === "fast-install" || products.some((p) => p.id === id) ? id : "vm";
  }
  onMount(syncTab);
  import UnattendedConfigure from "./UnattendedConfigure.svelte";
  import { configGeneratorTitle } from "../lib/unattended-config";
  type ThemeMode = "light" | "system" | "dark";
  let themeMode: ThemeMode = "system",
    resolvedTheme: "light" | "dark" = "light";
  let colorPickerOpen = false,
    accentHex = "#167c70",
    red = 22,
    green = 124,
    blue = 112;

  const themeColorKey = "toolbox:theme-color",
    legacyAccentKey = "toolbox:accent",
    themeKey = "toolbox:theme";
  function normalizeHex(value: string) {
    const compact = value.trim().replace(/^#/, "");
    return /^[0-9a-f]{6}$/i.test(compact) ? `#${compact.toLowerCase()}` : null;
  }
  function applyAccent(value: string, persist = true) {
    const hex = normalizeHex(value);
    if (!hex) return;
    accentHex = hex;
    red = Number.parseInt(hex.slice(1, 3), 16);
    green = Number.parseInt(hex.slice(3, 5), 16);
    blue = Number.parseInt(hex.slice(5, 7), 16);
    const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    const root = document.documentElement.style;
    root.setProperty("--accent", hex);
    root.setProperty("--accent-soft", `rgb(${red} ${green} ${blue} / 18%)`);
    root.setProperty("--accent-hover", `color-mix(in srgb, ${hex} 82%, black)`);
    root.setProperty(
      "--accent-contrast",
      luminance > 150 ? "#111827" : "#ffffff",
    );
    if (persist) localStorage.setItem(themeColorKey, hex);
  }
  function applyRgb() {
    red = Math.max(0, Math.min(255, Math.round(Number(red) || 0)));
    green = Math.max(0, Math.min(255, Math.round(Number(green) || 0)));
    blue = Math.max(0, Math.min(255, Math.round(Number(blue) || 0)));
    applyAccent(
      `#${[red, green, blue].map((value) => value.toString(16).padStart(2, "0")).join("")}`,
    );
  }
  function applyHex() {
    const hex = normalizeHex(accentHex);
    if (hex) applyAccent(hex);
  }
  function resetAccent() {
    localStorage.removeItem(themeColorKey);
    localStorage.removeItem(legacyAccentKey);
    document.documentElement.style.removeProperty("--accent");
    document.documentElement.style.removeProperty("--accent-soft");
    document.documentElement.style.removeProperty("--accent-hover");
    document.documentElement.style.removeProperty("--accent-contrast");
    accentHex = "#167c70";
    red = 22;
    green = 124;
    blue = 112;
  }
  function applyTheme(
    mode: ThemeMode,
    systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches,
  ) {
    resolvedTheme =
      mode === "dark" || (mode === "system" && systemDark) ? "dark" : "light";
    document.documentElement.dataset.theme = resolvedTheme;
    document.documentElement.dataset.themeMode = mode;
  }
  function setTheme(mode: ThemeMode) {
    themeMode = mode;
    localStorage.setItem(themeKey, mode);
    applyTheme(mode);
  }
  onMount(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const stored = localStorage.getItem(themeKey);
    themeMode =
      stored === "dark" || stored === "system" || stored === "light"
        ? stored
        : "system";
    applyTheme(themeMode, media.matches);
    const storedThemeColor =
      localStorage.getItem(themeColorKey) ??
      localStorage.getItem(legacyAccentKey);
    if (storedThemeColor) {
      applyAccent(storedThemeColor, false);
      localStorage.setItem(themeColorKey, storedThemeColor);
      localStorage.removeItem(legacyAccentKey);
    }
    const followSystem = (event: MediaQueryListEvent) => {
      if (themeMode === "system") applyTheme("system", event.matches);
    };
    media.addEventListener("change", followSystem);
    return () => media.removeEventListener("change", followSystem);
  });
</script>

<svelte:head
  ><meta
    name="theme-color"
    content={resolvedTheme === "dark" ? "#171a21" : "#f4f5f7"}
  /></svelte:head
>
<svelte:window on:hashchange={syncTab} />
<div class="app">
  <aside class="sidebar">
    <a
      class="brand"
      href={import.meta.env.BASE_URL}
      aria-label={$t("Kade's Kaspersky config generator home")}
      ><svg class="brand-icon" aria-hidden="true" viewBox="0 0 32 32"
        ><path d="M16 3 29 27H3Z" /></svg
      ><span>{$t("Kade's Kaspersky config generator")}</span></a
    >
    <div class="tool-nav" aria-label={$t("Generators")}>
      <a
        href="#vm"
        class="nav-item"
        class:nav-active={tab === "vm"}
        aria-current={tab === "vm" ? "page" : undefined}
      >
        <svg class="icon" aria-hidden="true" viewBox="0 0 24 24">
          <path d="M3 4h18v16H3zM6 9l3 3-3 3m5 0h6" />
        </svg>
        {$t(configGeneratorTitle)}
      </a>
      <a
        href="#fast-install"
        class="nav-item"
        class:nav-active={tab === "fast-install"}
        aria-current={tab === "fast-install" ? "page" : undefined}
      >
        <svg class="icon" aria-hidden="true" viewBox="0 0 24 24"
          ><path d="M3 4h18v16H3zM6 9l3 3-3 3m5 0h6" /></svg
        >
        {$t("KSC Linux fast_install config")}
      </a>
      {#each products as product}
        <a
          href={"#" + product.id}
          class="nav-item"
          class:nav-active={tab === product.id}
          aria-current={tab === product.id ? "page" : undefined}
        >
          <svg class="icon" aria-hidden="true" viewBox="0 0 24 24"
            ><path d="M3 4h18v16H3zM6 9l3 3-3 3m5 0h6" /></svg
          >
          {$t(product.title)}
        </a>
      {/each}
    </div>
    <div class="sidebar-actions">
      <div class="action-separator"><span>{$t("Appearance")}</span></div>
      <div class="appearance-controls">
        <div
          class="theme-switcher"
          role="radiogroup"
          aria-label={$t("Color theme")}
        >
          <button
            class:active={themeMode === "light"}
            role="radio"
            aria-checked={themeMode === "light"}
            aria-label={$t("Use light theme")}
            title={$t("Light")}
            on:click={() => setTheme("light")}
            ><svg aria-hidden="true" viewBox="0 0 24 24"
              ><circle cx="12" cy="12" r="4" /><path
                d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"
              /></svg
            ></button
          >
          <button
            class:active={themeMode === "system"}
            role="radio"
            aria-checked={themeMode === "system"}
            aria-label={$t("Use system theme")}
            title={$t("System")}
            on:click={() => setTheme("system")}
            ><svg aria-hidden="true" viewBox="0 0 24 24"
              ><circle cx="12" cy="12" r="8" /><path
                class="system-fill"
                d="M12 4a8 8 0 0 0 0 16Z"
              /></svg
            ></button
          >
          <button
            class:active={themeMode === "dark"}
            role="radio"
            aria-checked={themeMode === "dark"}
            aria-label={$t("Use dark theme")}
            title={$t("Dark")}
            on:click={() => setTheme("dark")}
            ><svg aria-hidden="true" viewBox="0 0 24 24"
              ><path
                d="M20 15.2A8.5 8.5 0 0 1 8.8 4 8.5 8.5 0 1 0 20 15.2Z"
              /></svg
            ></button
          >
        </div>
        <select
          class="language"
          aria-label={$t("Language")}
          title={$t("Language")}
          value={$locale}
          on:change={(e) => chooseLanguage(e.currentTarget.value)}
        >
          {#each Object.entries(languages) as [id, language]}<option
              value={id}
              lang={id}
              title={language.name}>{id.toUpperCase()}</option
            >{/each}
        </select>
        <div class="accent-picker">
          <button
            class="accent-button"
            aria-label={$t("Choose theme color")}
            aria-expanded={colorPickerOpen}
            title={$t("Theme color")}
            on:click={() => (colorPickerOpen = !colorPickerOpen)}
            ><svg aria-hidden="true" viewBox="0 0 24 24"
              ><path
                d="m19 3 2 2-9.5 9.5-3-3L18 2l1 1ZM7.5 12.5 4 16v4h4l3.5-3.5"
              /><path d="M3 21h7" /></svg
            ><span class="accent-dot" style={`background:${accentHex}`}
            ></span></button
          >
          {#if colorPickerOpen}<div class="color-menu">
              <strong>{$t("Theme color")}</strong>
              <button class="reset-accent" type="button" on:click={resetAccent}
                ><span></span>{$t("Default")}</button
              >
              <label
                >Hex <input
                  class="mono"
                  value={accentHex}
                  aria-invalid={!normalizeHex(accentHex)}
                  on:input={(event) => {
                    accentHex = event.currentTarget.value;
                    applyHex();
                  }}
                  placeholder="#167c70"
                /></label
              >
              <div class="rgb-fields">
                <label
                  >R <input
                    type="number"
                    min="0"
                    max="255"
                    bind:value={red}
                    inputmode="numeric"
                    on:change={applyRgb}
                  /></label
                >
                <label
                  >G <input
                    type="number"
                    min="0"
                    max="255"
                    bind:value={green}
                    inputmode="numeric"
                    on:change={applyRgb}
                  /></label
                >
                <label
                  >B <input
                    type="number"
                    min="0"
                    max="255"
                    bind:value={blue}
                    inputmode="numeric"
                    on:change={applyRgb}
                  /></label
                >
              </div>
            </div>{/if}
        </div>
      </div>
    </div>
  </aside>
  <main>
    <div class="content">
      <div hidden={tab !== "vm"}>
        <UnattendedConfigure active={tab === "vm"} />
      </div>
      <div hidden={tab !== "fast-install"}><FastInstall /></div>
      {#each products as product}
        <div hidden={tab !== product.id}>
          <Product {product} active={tab === product.id} />
        </div>
      {/each}
    </div>
  </main>
</div>

<style>
  .language {
    height: 41px;
    width: 54px;
    flex: 0 0 54px;
    margin-left: auto;
    appearance: none;
    text-align: center;
    text-align-last: center;
    padding: 0 0 0 20px;
    font: 600 12px system-ui;
    color: var(--nav-text);
    background-color: #dfe2e7;
    background-position: 7px center;
    background-repeat: no-repeat;
    background-size: 16px 16px;
    border: 1px solid var(--border-strong);
    border-radius: 24px;
    cursor: pointer;
  }
  .sidebar .appearance-controls {
    gap: 4px;
  }
  @media (min-width: 651px) and (max-width: 1449px) {
    .app .sidebar {
      width: 242px;
      padding-inline: 15px;
    }
  }
  :global(html[data-theme="dark"]) .language {
    background-color: #353a44;
    border-color: #3f4550;
  }
  .language:hover {
    box-shadow: inset 0 0 0 1px var(--accent);
  }
  .language option {
    background-color: var(--surface);
    color: var(--text);
    text-align: center;
  }
  .language,
  .language option {
    --globe: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23556070' stroke-width='1.8'%3E%3Ccircle cx='12' cy='12' r='10'/%3E%3Cellipse cx='12' cy='12' rx='4' ry='10'/%3E%3Cpath d='M2 12h20'/%3E%3C/svg%3E");
    background-image: var(--globe);
  }
  :global(html[data-theme="dark"]) .language,
  :global(html[data-theme="dark"]) .language option {
    --globe: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23dfe5ee' stroke-width='1.8'%3E%3Ccircle cx='12' cy='12' r='10'/%3E%3Cellipse cx='12' cy='12' rx='4' ry='10'/%3E%3Cpath d='M2 12h20'/%3E%3C/svg%3E");
  }
  @supports (appearance: base-select) {
    .language,
    .language::picker(select) {
      appearance: base-select;
    }
    .language {
      align-items: center;
      justify-content: center;
    }
    .language::picker-icon,
    .language option::checkmark {
      display: none;
    }
    .language::picker(select) {
      min-width: 76px;
      border: 1px solid var(--border-strong);
      border-radius: 10px;
      background: var(--surface);
      padding: 3px;
    }
    .language option {
      background-repeat: no-repeat;
      background-size: 16px 16px;
      background-position: 9px center;
      padding: 8px 8px 8px 34px;
      border-radius: 6px;
    }
    .language option:is(:hover, :focus, :checked) {
      background-color: var(--accent-soft);
    }
  }

  :global(*) {
    box-sizing: border-box;
  }
  :global(body) {
    margin: 0;
    background: #f4f6f8;
    color: #172637;
    font-family:
      Inter,
      ui-sans-serif,
      -apple-system,
      BlinkMacSystemFont,
      "Segoe UI",
      sans-serif;
    font-size: 16px;
  }
  :global(button),
  :global(input),
  :global(select),
  :global(textarea) {
    font: inherit;
  }
  :global(button),
  :global(a),
  :global(input),
  :global(select),
  :global(textarea) {
    outline-offset: 4px;
  }
  :global(button) {
    cursor: pointer;
  }
  .app {
    display: flex;
    min-height: 100vh;
  }
  .sidebar {
    width: 238px;
    background: #101c2d;
    color: #dce5ef;
    padding: 33px 23px;
    display: flex;
    flex-direction: column;
    flex-shrink: 0;
  }
  .brand {
    text-decoration: none;
    color: #fff;
    display: flex;
    align-items: center;
    gap: 10px;
    font-weight: 750;
    font-size: 23px;
    letter-spacing: -1px;
  }
  .brand-icon {
    font-size: 42px;
    color: #65d6bc;
    line-height: 1;
  }
  .nav-item {
    display: flex;
    gap: 12px;
    font-size: 14px;
    background: #203247;
    border: 1px solid #31485e;
    border-radius: 6px;
    padding: 13px;
    color: #f3f8fd;
    margin-top: 0;
    width: 100%;
    text-align: left;
    align-items: center;
    line-height: 1.4;
  }
  .tool-nav {
    display: grid;
    gap: 8px;
    margin-top: 40px;
  }
  main {
    min-width: 0;
    flex: 1;
  }
  .content {
    max-width: 1560px;
    margin: auto;
    padding: 37px 38px 20px;
  }
  .sidebar-actions {
    margin-top: auto;
    padding-top: 30px;
  }
  .action-separator {
    display: flex;
    align-items: center;
    gap: 9px;
    color: #6f8298;
    font-size: 11px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    margin: 17px 0 12px;
  }
  .action-separator::before,
  .action-separator::after {
    content: "";
    height: 1px;
    background: #2e4053;
    flex: 1;
  }
  :global(html) {
    color-scheme: light;
    --app-bg: #fff;
    --sidebar-bg: #f4f5f7;
    --surface: #fff;
    --surface-soft: #f6f7f9;
    --border: #dde1e7;
    --border-strong: #cbd2dc;
    --text: #23272f;
    --text-soft: #69717d;
    --accent: #167c70;
    --accent-soft: #dcefeb;
    --accent-hover: #12655c;
    --accent-contrast: #ffffff;
    --nav-text: #35404d;
    --shadow: 0 1px 2px #17202b0a;
  }
  :global(html[data-theme="dark"]) {
    color-scheme: dark;
    --app-bg: #171a21;
    --sidebar-bg: #20242c;
    --surface: #222731;
    --surface-soft: #292e38;
    --border: #383f4b;
    --border-strong: #4a5260;
    --text: #edf1f5;
    --text-soft: #aab2bf;
    --accent: #64c9b6;
    --accent-soft: #263f3c;
    --accent-hover: #52aa9a;
    --accent-contrast: #111827;
    --nav-text: #e5eaf0;
    --shadow: none;
  }
  :global(body) {
    background: var(--app-bg);
    color: var(--text);
  }
  main {
    background: var(--app-bg);
  }
  .sidebar {
    background: var(--sidebar-bg);
    color: var(--nav-text);
    border-right: 1px solid var(--border);
    padding: 30px 20px;
  }
  .brand {
    color: var(--text);
  }
  .brand-icon {
    color: var(--accent);
  }
  .nav-item {
    background: transparent;
    border-color: transparent;
    color: var(--nav-text);
    text-decoration: none;
  }
  .nav-item:hover,
  .nav-item.nav-active {
    background: var(--accent-soft);
    border-color: transparent;
    color: var(--nav-text);
    border-radius: 9px;
  }
  .action-separator {
    color: var(--text-soft);
  }
  .action-separator::before,
  .action-separator::after {
    background: var(--border);
  }
  .content {
    max-width: none;
    padding: 36px 42px 24px;
  }
  .icon {
    width: 16px;
    height: 16px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
    flex: 0 0 auto;
  }
  .brand-icon {
    width: 31px;
    height: 31px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linejoin: round;
    flex: 0 0 auto;
  }
  .brand {
    letter-spacing: -0.5px;
    font-size: 19px;
    line-height: 1.24;
  }
  .theme-switcher {
    display: inline-flex;
    align-self: flex-start;
    gap: 2px;
    padding: 4px;
    background: #dfe2e7;
    border: 1px solid #d5d9df;
    border-radius: 999px;
  }
  .appearance-controls {
    display: flex;
    align-items: flex-start;
    gap: 9px;
    width: 100%;
  }
  .accent-picker {
    position: relative;
    display: inline-flex;
    margin-left: auto;
    padding: 4px;
    background: var(--surface);
    border: 1px solid var(--border-strong);
    border-radius: 999px;
  }
  .accent-button {
    position: relative;
    display: grid;
    place-items: center;
    width: 31px;
    height: 31px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: transparent;
  }
  .accent-button svg {
    width: 18px;
    height: 18px;
    fill: none;
    stroke: var(--nav-text);
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .accent-button:hover,
  .accent-button[aria-expanded="true"] {
    background: var(--surface-soft);
  }
  .accent-button .accent-dot {
    position: absolute;
    right: 1px;
    bottom: 1px;
    width: 9px;
    height: 9px;
    border: 1px solid var(--surface);
    border-radius: 50%;
    box-shadow: 0 0 0 1px var(--border-strong);
  }
  .color-menu {
    position: absolute;
    right: 0;
    bottom: calc(100% + 10px);
    z-index: 10;
    width: min(202px, calc(100vw - 32px));
    max-height: calc(100vh - 32px);
    overflow-y: auto;
    padding: 15px;
    background: var(--surface);
    border: 1px solid var(--border-strong);
    border-radius: 9px;
    box-shadow: 0 12px 34px #1118272b;
  }
  .color-menu strong {
    display: block;
    margin-bottom: 13px;
    color: var(--text);
    font-size: 14px;
  }
  .reset-accent {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    margin: 0 0 13px;
    padding: 8px 9px;
    border: 1px solid var(--border);
    border-radius: 6px;
    background: var(--surface-soft);
    color: var(--text);
    font-size: 12px;
    text-align: left;
  }
  .reset-accent span {
    width: 13px;
    height: 13px;
    border-radius: 50%;
    background: #167c70;
    box-shadow: 0 0 0 1px var(--border-strong);
  }
  .color-menu label {
    margin-bottom: 12px;
    font-size: 12px;
  }
  .color-menu input:not([type="checkbox"]) {
    margin-top: 5px;
    padding: 8px;
  }
  .color-menu input[aria-invalid="true"] {
    border-color: #b64a3b;
  }
  .rgb-fields {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 7px;
  }
  .rgb-fields label {
    min-width: 0;
    margin: 0;
  }
  .rgb-fields input[type="number"] {
    min-width: 0;
    width: 100%;
    padding-right: 4px;
    appearance: textfield;
  }
  .rgb-fields input[type="number"]::-webkit-inner-spin-button,
  .rgb-fields input[type="number"]::-webkit-outer-spin-button {
    margin: 0;
    appearance: none;
  }
  .theme-switcher button {
    display: grid;
    place-items: center;
    width: 31px;
    height: 31px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: #5f6670;
    line-height: 1;
  }
  .theme-switcher button svg {
    width: 18px;
    height: 18px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .theme-switcher button .system-fill {
    fill: currentColor;
    stroke: none;
  }
  .theme-switcher button:hover {
    background: #ffffff99;
  }
  .theme-switcher button.active {
    background: #343943;
    color: #fff;
    box-shadow: 0 1px 4px #11182730;
  }
  .theme-switcher button:first-child.active {
    color: #ffd12b;
  }
  .theme-switcher button:last-child.active {
    color: #ffe15b;
  }
  :global(html[data-theme="dark"]) .theme-switcher {
    background: #353a44;
    border-color: #3f4550;
  }
  :global(html[data-theme="dark"]) .theme-switcher button {
    color: #bcc4cf;
  }
  :global(html[data-theme="dark"]) .theme-switcher button.active {
    background: #171a21;
    color: #fff;
  }
  :global(html[data-theme="dark"]) .theme-switcher button:hover {
    background: #ffffff12;
  }
  label {
    display: block;
    font-size: 14px;
    font-weight: 550;
    color: var(--nav-text);
  }
  input {
    width: 100%;
    min-width: 0;
    border: 1px solid var(--border-strong);
    border-radius: 5px;
    background: var(--surface);
    color: var(--text);
    padding: 10px;
    margin-top: 6px;
  }
  @media (min-width: 651px) {
    .sidebar {
      position: sticky;
      top: 0;
      height: 100dvh;
      align-self: flex-start;
      z-index: 5;
    }
    .tool-nav {
      overflow-y: auto;
      min-height: 0;
    }
    .sidebar-actions {
      flex: none;
    }
    .color-menu {
      max-height: calc(100dvh - 100px);
    }
  }
  @media (min-width: 1450px) {
    .sidebar {
      width: 255px;
    }
  }
  @media (max-width: 1100px) {
    .sidebar {
      width: 200px;
    }
    .brand {
      font-size: 20px;
    }
  }
  @media (max-width: 650px) {
    .theme-switcher {
      margin-top: 0;
    }
    .content {
      padding: 25px 17px;
    }
    .sidebar-actions {
      display: grid;
      grid-template-columns: 1fr;
    }
    .sidebar {
      border-right: 0;
      border-bottom: 1px solid var(--border);
    }
    .app {
      display: block;
    }
    .sidebar {
      width: 100%;
      padding: 17px 20px;
      display: block;
    }
    .brand {
      font-size: 21px;
    }
    .tool-nav {
      margin-top: 16px;
    }
    .sidebar-actions {
      padding-top: 0;
    }
  }
</style>
