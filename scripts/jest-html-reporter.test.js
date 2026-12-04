const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const JestHtmlReporter = require("./jest-html-reporter.cjs");
const { renderReport } = JestHtmlReporter;

function createResults(title, success = true) {
  return {
    success,
    numPassedTests: success ? 1 : 0,
    numFailedTests: success ? 0 : 1,
    numPendingTests: 0,
    testResults: [
      {
        testFilePath: path.join(process.cwd(), "sample.test.js"),
        assertionResults: [
          {
            ancestorTitles: ["sample suite"],
            title,
            status: success ? "passed" : "failed",
            failureMessages: success ? [] : ["Expected <main>"],
          },
        ],
      },
    ],
  };
}

describe("JestHtmlReporter", () => {
  it("renders escaped test names and failed-test details", () => {
    const html = renderReport(createResults("renders <main>", false));

    expect(html).toContain("Failed: 1");
    expect(html).toContain("renders &lt;main&gt;");
    expect(html).toContain("Expected &lt;main&gt;");
  });

  it("overwrites the same report file on each completed run", () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), "harness-report-"));
    const outputFile = path.join(directory, "report.html");
    const reporter = new JestHtmlReporter({}, { outputFile });

    try {
      reporter.onRunComplete([], createResults("first run"));
      reporter.onRunComplete([], createResults("second run"));

      const report = fs.readFileSync(outputFile, "utf8");
      expect(report).toContain("second run");
      expect(report).not.toContain("first run");
    } finally {
      fs.rmSync(directory, { recursive: true, force: true });
    }
  });
});
