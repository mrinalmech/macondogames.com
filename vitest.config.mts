import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Unit tests sit beside the code they test as *.test.ts. They run in Node,
// because what they cover is server code and pure functions. Anything that
// needs a real browser, layout, or the built site is a Playwright test in e2e/.
export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    // server-only throws outside React's server build. The tests run server
    // code in plain Node, so they get the package's empty server entry.
    alias: {
      "server-only": fileURLToPath(new URL("node_modules/server-only/empty.js", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    restoreMocks: true,
    unstubEnvs: true,
    unstubGlobals: true,
  },
});
