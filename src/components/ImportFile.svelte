<script lang="ts">
  import { t } from "../lib/i18n";
  export let filename: string;
  export let load: (text: string) => void;
  export let fail: (message: string) => void;
  let picker: HTMLInputElement;
  async function read() {
    const file = picker.files?.[0];
    picker.value = "";
    if (!file) return;
    let text: string;
    try {
      text = await file.text();
    } catch {
      fail("Could not read the selected file.");
      return;
    }
    try {
      load(text.replace(/^\uFEFF/, ""));
    } catch (error) {
      fail(
        error instanceof Error ? error.message : "Invalid configuration file.",
      );
    }
  }
</script>

<input
  type="file"
  hidden
  bind:this={picker}
  aria-label={$t("Import") + " " + filename}
  accept={filename.endsWith(".json")
    ? ".json,application/json"
    : filename.endsWith(".txt")
      ? ".txt,text/plain"
      : ".yaml,.yml,.template,application/yaml,text/yaml"}
  on:change={read}
/>
<button
  type="button"
  class="secondary"
  title={$t("Import") + " " + filename}
  on:click={() => picker.click()}>{$t("Import config")}</button
>
