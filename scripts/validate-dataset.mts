/**
 * Validates data/translations.json and prints the real supported-language count.
 * Usage: npm run validate:data   (exits non-zero on any error)
 */
import { readFileSync } from "node:fs";
import { validateDataset } from "../lib/translations/validate.ts";

const data = JSON.parse(readFileSync(new URL("../data/translations.json", import.meta.url), "utf8"));
const report = validateDataset(data);

for (const issue of report.issues) {
  const line = `${issue.level.toUpperCase()}${issue.id ? ` [${issue.id}]` : ""}: ${issue.message}`;
  if (issue.level === "error") console.error(line);
  else if (process.argv.includes("--verbose")) console.warn(line);
}

const warnings = report.issues.filter((i) => i.level === "warning").length;
console.log(
  `${report.ok ? "✓" : "✗"} ${report.stats.entries} entries · ${report.stats.distinctLanguages} distinct languages · ` +
    `${report.stats.scripts} scripts · ${JSON.stringify(report.stats.byStatus)} · ${warnings} warnings (--verbose to list)`,
);
process.exit(report.ok ? 0 : 1);
