<script lang="ts">
  import { t } from "../lib/i18n";
  export let text: string;
  export let field: string;
  let open = false;
  let button: HTMLButtonElement;
  let tip: HTMLSpanElement;
  let pinned = false;
  let openedAt = 0;
  function close() {
    open = false;
    pinned = false;
  }
  function show() {
    openedAt = window.scrollY;
    const r = button.getBoundingClientRect();
    tip.style.left =
      Math.max(10, Math.min(innerWidth - tip.offsetWidth - 10, r.left - 15)) +
      "px";
    tip.style.top =
      (r.bottom + tip.offsetHeight + 12 > innerHeight
        ? r.top - tip.offsetHeight - 7
        : r.bottom + 7) + "px";
    open = true;
  }
  function toggle() {
    if (pinned) close();
    else {
      show();
      pinned = true;
    }
  }
</script>

<svelte:window
  on:scroll={() => {
    if (open && window.scrollY !== openedAt) close();
  }}
  on:resize={close}
  on:keydown={(e) => {
    if (e.key === "Escape") close();
  }}
  on:pointerdown={(e) => {
    if (e.target !== button) close();
  }}
/>
<button
  type="button"
  bind:this={button}
  aria-label={$t("Help for") + " " + $t(field)}
  aria-description={$t(text)}
  aria-expanded={open}
  on:pointerenter={(e) => {
    if (e.pointerType === "mouse") show();
  }}
  on:pointerleave={() => {
    if (!pinned) close();
  }}
  on:blur={close}
  on:click={toggle}>i</button
>
<span bind:this={tip} role="tooltip" class:open>{$t(text)}</span>

<style>
  button {
    background: transparent;
    color: var(--nav-text);
    border: 1.4px solid currentColor;
    border-radius: 50%;
    width: 17px;
    height: 17px;
    flex: none;
    display: inline-grid;
    place-items: center;
    padding: 0;
    font:
      700 12px/1 Georgia,
      serif;
    cursor: help;
    opacity: 0.78;
  }
  button:hover,
  button:focus-visible,
  button[aria-expanded="true"] {
    opacity: 1;
    background: var(--accent-soft);
    color: var(--accent);
  }
  span {
    position: fixed;
    z-index: 100;
    visibility: hidden;
    pointer-events: none;
    top: 0;
    left: 0;
    width: min(280px, calc(100vw - 20px));
    padding: 11px 14px;
    font-size: 13px;
    font-weight: 400;
    line-height: 1.5;
    color: var(--text);
    background: var(--surface);
    border: 1px solid var(--border-strong);
    border-radius: 8px;
    box-shadow: 0 6px 24px #0003;
  }
  .open {
    visibility: visible;
  }
</style>
