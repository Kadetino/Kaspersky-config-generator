import { defineConfig } from "astro/config";
import svelte from "@astrojs/svelte";
export default defineConfig({ base: process.env.PAGES_BASE || "/", integrations: [svelte()], output: "static" });
