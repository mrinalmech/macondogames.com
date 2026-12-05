import { defineConfig } from "vitest/config";

// Unit tests sit beside the code they test as *.test.ts. They run in Node,
// because what they cover is server code and pure functions. Anything that
// needs a real browser, layout, or the built site is a Playwright test in e2e/.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    restoreMocks: true,
    unstubEnvs: true,
    unstubGlobals: true,
  },
});
