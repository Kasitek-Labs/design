import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

export default defineConfig({
  plugins: process.env.VITE_SPLIT === "1" ? [] : [viteSingleFile()],
});
