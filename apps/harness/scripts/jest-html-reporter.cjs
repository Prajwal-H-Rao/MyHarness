const fs = require("node:fs");
const path = require("node:path");

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

function renderReport(results) {
  const assertions = (results.testResults ?? []).flatMap((suite) =>
    (suite.testResults ?? suite.assertionResults ?? []).map((test) => ({
      file: path.relative(process.cwd(), suite.testFilePath),
      name: [...(test.ancestorTitles ?? []), test.title].join(" › "),
      status: test.status ?? "unknown",
      failure: (test.failureMessages ?? []).join("\n"),
    })),
  );
  const rows = assertions.length
    ? assertions.map(({ file, name, status, failure }) => `
      <tr class="${escapeHtml(status)}">
        <td>${escapeHtml(status)}</td>
        <td>${escapeHtml(file)}</td>
        <td>${escapeHtml(name)}${failure ? `<details><summary>Failure details</summary><pre>${escapeHtml(failure)}</pre></details>` : ""}</td>
      </tr>`).join("")
    : '<tr><td colspan="3">No tests reported.</td></tr>';
  const passed = results.numPassedTests ?? 0;
  const failed = results.numFailedTests ?? 0;
  const skipped = results.numPendingTests ?? 0;
  const completed =
    failed === 0 && (results.numRuntimeErrorTestSuites ?? 0) === 0
      ? "Passed"
      : "Failed";

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Jest test report</title>
  <style>
    body{font:15px/1.5 system-ui,sans-serif;margin:2rem;color:#202a25;background:#f0f2ef}
    main{max-width:1100px;margin:auto}table{width:100%;border-collapse:collapse;background:#fff}
    th,td{text-align:left;padding:.65rem;border-bottom:1px solid #d7ded9}
    th{background:#e8ece8}.passed td:first-child{color:#246447}.failed td:first-child{color:#a64239}
    pre{white-space:pre-wrap;overflow-wrap:anywhere}details{margin-top:.5rem}
  </style>
</head>
<body>
  <main>
    <h1>Jest test report: ${completed}</h1>
    <p>Passed: ${passed} · Failed: ${failed} · Skipped: ${skipped}</p>
    <table>
      <thead><tr><th>Status</th><th>Test file</th><th>Test</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  </main>
</body>
</html>
`;
}

class JestHtmlReporter {
  constructor(_globalConfig, options = {}) {
    this.outputFile = path.resolve(
      process.cwd(),
      options.outputFile ?? "test-report.html",
    );
  }

  onRunComplete(_contexts, results) {
    fs.writeFileSync(this.outputFile, renderReport(results), "utf8");
  }
}

module.exports = JestHtmlReporter;
module.exports.renderReport = renderReport;
