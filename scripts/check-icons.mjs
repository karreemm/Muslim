#!/usr/bin/env node

/**
 * Icon-library guard.
 *
 * The project uses Tabler Icons only. This fails if an old icon import or
 * type reappears in application code.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCAN_DIRS = ["app", "components", "context", "hooks", "lib", "utils", "constants"];
const EXT = /\.(tsx|ts)$/;
const SKIP = /node_modules|\.next|\.git/;

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (SKIP.test(full)) continue;
    if (entry.isDirectory()) walk(full, out);
    else if (EXT.test(entry.name)) out.push(full);
  }
  return out;
}

const rules = [
  {
    label: 'Font Awesome import',
    test: /from\s+["']@fortawesome\//,
  },
  {
    label: "lucide-react import",
    test: /from\s+["']lucide-react["']/,
  },
  {
    label: "FontAwesomeIcon usage",
    test: /\bFontAwesomeIcon\b/,
  },
  {
    label: "Font Awesome IconDefinition type",
    test: /\bIconDefinition\b/,
  },
];

const files = SCAN_DIRS.flatMap((dir) => {
  const full = path.join(root, dir);
  return fs.existsSync(full) ? walk(full) : [];
});

const violations = [];
for (const file of files) {
  const text = fs.readFileSync(file, "utf8");
  for (const rule of rules) {
    if (!rule.test.test(text)) continue;
    violations.push({
      file: path.relative(root, file).replace(/\\/g, "/"),
      label: rule.label,
    });
  }
}

if (violations.length === 0) {
  console.log(`Icon guard: OK (${files.length} files scanned)`);
  process.exit(0);
}

console.error(`Icon guard: ${violations.length} violation(s)\n`);
for (const violation of violations) {
  console.error(`- ${violation.label}: ${violation.file}`);
}
console.error("\nUse @tabler/icons-react only. See docs/icon-migration-report.md.");
process.exit(1);
