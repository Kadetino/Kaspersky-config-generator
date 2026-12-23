<script lang="ts">
  import { t } from "../lib/i18n";
  export let content: string;
  export let filename: string;
  export let label: string;
  export let title = "Live preview";
  export let copyLabel: string;
  export let onCopy: () => void;
  $: lines = content.split("\n");
</script>

<section class="preview" aria-label={$t(label)}>
  <div class="preview-heading">
    <div>
      <span class="code-icon" aria-hidden="true">&lt;/&gt;</span>
      <h2>{$t(title)}</h2>
    </div>
    <button type="button" on:click={onCopy}>{$t(copyLabel)}</button>
  </div>
  <div class="file-bar"><span>{filename}</span></div>
  <div class="code-scroll" role="region" aria-label={$t(label)} tabindex="0">
    {#if lines.length > 400}<pre
        class="large">{content}</pre>{:else}<pre>{#each lines as line, i}<span
            class="code-line"
            ><span class="line-number" aria-hidden="true">{i + 1}</span><code
              >{line}</code
            ></span
          >{/each}</pre>{/if}
  </div>
  <div class="preview-footer"><span>{$t("lines", lines.length)}</span></div>
</section>

<style>
  .large {
    padding-inline: 16px;
    color: #a6d4cc;
  }
  .preview {
    background: #142131;
    border: 1px solid #263547;
    border-radius: 8px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 640px;
  }
  .preview-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 23px 20px;
    color: #e2e9f1;
  }
  .code-icon {
    color: #7b9f9c;
    font-family: monospace;
    font-size: 15px;
  }
  .preview-heading button {
    border: 1px solid #3a4b5c;
    border-radius: 4px;
    background: #203042;
    color: #b9c8d8;
    padding: 5px 9px;
    font-size: 11px;
  }
  .file-bar {
    display: flex;
    justify-content: space-between;
    background: #1b2a3b;
    border-top: 1px solid #2d3b4b;
    border-bottom: 1px solid #2d3b4b;
    padding: 12px 20px;
    font-family: monospace;
    font-size: 11px;
    color: #a3b3c3;
  }
  .code-scroll {
    flex: 1;
    height: 500px;
    overflow: auto;
    padding-top: 19px;
  }
  pre {
    margin: 0;
    padding-bottom: 20px;
    font-size: 11px;
    line-height: 1.9;
    tab-size: 2;
  }
  .code-line {
    display: flex;
    min-height: 21px;
  }
  .line-number {
    color: #52677b;
    user-select: none;
    position: sticky;
    left: 0;
    background: #142131;
    flex: 0 0 43px;
    text-align: right;
    padding-right: 14px;
  }
  .code-line code {
    color: #a6d4cc;
    padding-right: 22px;
    white-space: pre;
  }
  .preview-footer {
    display: flex;
    justify-content: space-between;
    padding: 13px 20px;
    border-top: 1px solid #2b3b4c;
    color: #7790a5;
    font-size: 10px;
  }
  .preview-heading > div {
    display: flex;
    align-items: center;
    gap: 11px;
  }
  h2 {
    font-size: 15px;
    font-weight: 600;
    margin: 0;
  }
  .file-bar {
    gap: 0.6rem;
    flex-wrap: wrap;
    overflow-wrap: anywhere;
  }
  .preview-heading button,
  .file-bar,
  .preview-footer,
  pre {
    font-size: 12px;
  }
  @media (max-width: 1050px) {
    .preview {
      min-height: 430px;
    }
    .code-scroll {
      height: 370px;
      max-height: 440px;
    }
  }
  @media (max-width: 650px) {
    .preview {
      min-height: 400px;
    }
  }
</style>
