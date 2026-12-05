#!/usr/bin/env node
import fs from "node:fs";

const REQUIRED = ["title_original", "source_channel"];
const ALLOWED_RIGHTS = new Set([
  "", "unknown", "public_domain_work_only", "permission_verified",
  "open_license_verified", "restricted"
]);
const ALLOWED_REVIEW = new Set([
  "", "candidate", "metadata_checked", "attribution_review",
  "rights_review", "owner_approved_metadata_only",
  "owner_approved_file", "rejected"
]);

function parseCsv(input) {
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i], next = input[i + 1];
    if (quoted) {
      if (ch === '"' && next === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"' && field.length === 0) quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n") { row.push(field.replace(/\r$/, "")); rows.push(row); row = []; field = ""; }
    else field += ch;
  }
  if (quoted) throw new Error("CSV contains an unclosed quoted field.");
  if (field.length || row.length) { row.push(field.replace(/\r$/, "")); rows.push(row); }
  return rows.filter(r => !(r.length === 1 && r[0] === ""));
}

function norm(value) {
  return String(value ?? "").normalize("NFKC").toLocaleLowerCase("ar")
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[أإآ]/g, "ا").replace(/ى/g, "ي")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function main() {
  const file = process.argv[2];
  if (!file) {
    console.error("Usage: node scripts/catalog/validate-metadata-csv.mjs <file.csv>");
    process.exitCode = 2; return;
  }
  const parsed = parseCsv(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
  if (!parsed.length) throw new Error("CSV is empty.");
  const headers = parsed[0].map(h => h.trim());
  const duplicates = headers.filter((h, i) => headers.indexOf(h) !== i);
  if (duplicates.length) throw new Error("Duplicate column names: " + [...new Set(duplicates)].join(", "));
  const missing = REQUIRED.filter(h => !headers.includes(h));
  if (missing.length) throw new Error("Missing required columns: " + missing.join(", "));
  const records = parsed.slice(1).map((cells, index) => {
    const values = Object.fromEntries(headers.map((h, i) => [h, (cells[i] ?? "").trim()]));
    return { line: index + 2, values };
  });
  const errors = [], warnings = [], seen = new Map();
  for (const { line, values: v } of records) {
    if (headers.some((h, i) => (parsed[line - 1][i] ?? "") !== undefined) && parsed[line - 1].length > headers.length)
      warnings.push({ line, message: "Extra CSV columns were ignored." });
    for (const key of REQUIRED) if (!v[key]) errors.push({ line, field: key, message: "Required value is empty." });
    if (v.rights_status && !ALLOWED_RIGHTS.has(v.rights_status))
      errors.push({ line, field: "rights_status", message: "Unknown rights status." });
    if (v.review_status && !ALLOWED_REVIEW.has(v.review_status))
      errors.push({ line, field: "review_status", message: "Unknown review status." });
    if (v.redistribution_permission === "yes" &&
        !["permission_verified", "open_license_verified"].includes(v.rights_status))
      errors.push({ line, field: "redistribution_permission", message: "Permission cannot be yes without verified permission or license." });
    if (v.redistribution_permission === "yes" && !v.rights_evidence_url)
      errors.push({ line, field: "rights_evidence_url", message: "Rights evidence URL is required when redistribution permission is yes." });
    if (!v.source_message_url) warnings.push({ line, field: "source_message_url", message: "Original post URL is missing; retain another auditable discovery reference." });
    if (!v.author_original) warnings.push({ line, field: "author_original", message: "Author is blank; verify whether the work is anonymous or attribution is pending." });
    const key = norm(v.title_original) + "|" + norm(v.author_original);
    if (key !== "|" && seen.has(key))
      warnings.push({ line, field: "title_original", message: "Possible duplicate of line " + seen.get(key) + "." });
    else if (key !== "|") seen.set(key, line);
  }
  const report = { file, records: records.length, errors: errors.length, warnings: warnings.length, error_details: errors, warning_details: warnings };
  console.log(JSON.stringify(report, null, 2));
  if (errors.length) process.exitCode = 1;
}

try { main(); }
catch (error) { console.error(error.message); process.exitCode = 2; }
