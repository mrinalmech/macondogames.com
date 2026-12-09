// Lighthouse CI: the performance budget the Test workflow checks on every
// pull request, against the build the end-to-end tests just made.
//
//   npx next start -p 3200   (after a build), then
//   npx @lhci/cli@0.16.1 autorun
//
// The byte budgets are the gate, because a CI runner's timings swing from run
// to run and sizes do not. The live home page loaded about 200 KB of
// compressed JavaScript when this was set, so 300 KB leaves room to grow and
// still catches a heavy dependency landing in the client bundle. The scores
// only warn.
module.exports = {
  ci: {
    collect: {
      url: [
        "http://localhost:3200/",
        "http://localhost:3200/blog",
        "http://localhost:3200/press",
        "http://localhost:3200/contact",
      ],
      numberOfRuns: 1,
    },
    assert: {
      assertions: {
        "resource-summary:script:size": ["error", { maxNumericValue: 300_000 }],
        "resource-summary:third-party:count": ["warn", { maxNumericValue: 10 }],
        "categories:performance": ["warn", { minScore: 0.8 }],
        "categories:seo": ["error", { minScore: 0.9 }],
        "categories:best-practices": ["warn", { minScore: 0.9 }],
      },
    },
    upload: {
      // Kept as a workflow artifact rather than sent to a public host.
      target: "filesystem",
      outputDir: "lighthouse-report",
    },
  },
};
