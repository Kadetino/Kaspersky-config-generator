<script lang="ts">
  export let revealed: boolean;
</script>

<svg
  aria-hidden="true"
  width="20"
  height="20"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="1.8"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  {#if revealed}
    <path
      d="M3 3l18 18M9.6 5.3A10 10 0 0 1 12 5c6.5 0 10 7 10 7a19 19 0 0 1-3.1 4.1M6.2 6.8A17 17 0 0 0 2 12s3.5 7 10 7c1.9 0 3.5-.6 5-1.5M9.9 9.9a3 3 0 0 0 4.2 4.2"
    />
  {:else}
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
    <circle cx="12" cy="12" r="3" />
  {/if}
</svg>
