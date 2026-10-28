import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const stubs = fileURLToPath(new URL("./stubs", import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: /^gi:\/\/(\w+)(\?.*)?$/, replacement: `${stubs}/gi/$1.ts` },
      { find: /^ags$/, replacement: `${stubs}/ags.ts` },
      { find: /^ags\/gtk4$/, replacement: `${stubs}/ags-gtk4.ts` },
    ],
  },
  test: {
    environment: "node",
    include: ["*.test.ts"],
  },
});
