<script lang="ts">
  import { t } from "../lib/i18n";
  import { onDestroy } from "svelte";
  const command =
    'sudo env KVMANSWERSFILE="$(pwd)/vm_answers.json" /opt/kaspersky/vulnerability-management/helper/helper.sh unattendedconfigure';
  let copied = false;
  let failed = false;
  let timer: ReturnType<typeof setTimeout>;
  onDestroy(() => clearTimeout(timer));
  async function copy() {
    clearTimeout(timer);
    failed = false;
    try {
      await navigator.clipboard.writeText(command);
      copied = true;
      timer = setTimeout(() => (copied = false), 2000);
    } catch {
      copied = false;
      failed = true;
    }
  }
</script>

<section class="panel">
  <header>
    <h2>{$t("Installation command")}</h2>
    <button class="secondary" type="button" on:click={copy} aria-live="polite"
      >{$t(copied ? "Copied" : "Copy")}</button
    >
  </header>
  <code dir="ltr">{command}</code>
  <p>{$t("Run from the folder containing vm_answers.json.")}</p>
  {#if failed}<p class="notice" role="alert">
      {$t("Clipboard unavailable. Select and copy the preview text instead.")}
    </p>{/if}
</section>

<style>
  section {
    padding: 18px 20px;
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
  }
  button.secondary {
    padding: 6px 10px;
    border: 1px solid var(--border-strong);
    border-radius: 5px;
    font-size: 12px;
  }
  code {
    display: block;
    margin-top: 14px;
    padding: 14px 16px;
    line-height: 1.75;
    font-size: 13px;
    overflow-wrap: anywhere;
    user-select: all;
    border-radius: 6px;
    background: #142131;
    color: #b1e3dc;
  }
  section p {
    color: var(--text-soft);
    font-size: 13px;
    margin: 12px 0 0;
    overflow-wrap: anywhere;
  }
</style>
