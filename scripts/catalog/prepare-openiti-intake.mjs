#!/usr/bin/env node
/**
 * Convert an OpenITI/KITAB metadata snapshot into the library's review CSV.
 * Metadata-only: never fetches source_uri, downloads text, writes to a database,
 * approves rights, or publishes records.
 *
 * Usage:
 *   node scripts/catalog/prepare-openiti-intake.mjs input.json output.csv
 */
import fs from "node:fs";

const HEADERS = [
  "record_id", "source_channel", "source_message_url", "discovery_date",
  "title_original", "title_normalized", "author_original", "author_normalized",
  "contributor_roles", "tradition", "tradition_evidence", "subject", "language",
  "edition", "publisher", "publication_year", "volume_count", "page_count",
  "format", "identifier_isbn_issn", "official_catalog_url", "rights_holder",
  "rights_status", "rights_evidence_url", "redistribution_permission",
  "duplicate_group", "attribution_status", "review_status", "owner_review_notes"
];

function csv(value) {
  const s = value == null ? "" : String(value);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function normalize(value) {
  return String(value ?? "").normalize("NFKC").toLocaleLowerCase("ar")
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[أإآ]/g, "ا").replace(/ى/g, "ي")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}
function pick(header, ...keys) {
  for (const key of keys) {
    const value = header?.[key];
    if (value && value !== "NODATA") return value;
  }
  return "";
}
function main() {
  const [input, output] = process.argv.slice(2);
  if (!input || !output) {
    console.error("Usage: node scripts/catalog/prepare-openiti-intake.mjs <snapshot.json> <output.csv>");
    process.exitCode = 2; return;
  }
  const snapshot = JSON.parse(fs.readFileSync(input, "utf8").replace(/^\uFEFF/, ""));
  if (!Array.isArray(snapshot.records)) throw new Error("Input JSON must contain a records array.");
  const rows = [HEADERS];
  for (const [index, item] of snapshot.records.entries()) {
    const header = item.source_metadata?.openiti_header ?? {};
    const title = item.work_title ?? pick(header, "010.BookTITLE", "020.BookTITLE");
    const author = item.author ?? pick(header, "001.AuthorNAME", "010.AuthorNAME");
    const attributionConflict = item.attribution_review_required === true;
    const notes = [
      item.notes ?? "",
      item.attribution_review_note ?? "",
      "Metadata snapshot only. Verify bibliographic attribution, exact edition, and rights independently.",
      item.source_uri ? "Upstream text URI (not downloaded): " + item.source_uri : ""
    ].filter(Boolean).join(" ");
    const row = {
      record_id: item.version_uri ?? "openiti-" + (index + 1),
      source_channel: "OpenITI/KITAB metadata snapshot",
      source_message_url: item.source_uri ?? snapshot.dataset_url ?? "",
      discovery_date: snapshot.updated_at ?? "",
      title_original: title,
      title_normalized: normalize(title),
      author_original: author,
      author_normalized: normalize(author),
      contributor_roles: "",
      tradition: item.tradition ?? "",
      tradition_evidence: item.source_metadata?.repository ?? "",
      subject: item.subject ?? "",
      language: item.language ?? "",
      edition: pick(header, "013.EdPUBLISHER", "043.EdPUBLISHER"),
      publisher: pick(header, "013.EdPUBLISHER", "043.EdPUBLISHER"),
      publication_year: pick(header, "045.EdYEAR"),
      volume_count: pick(header, "014.BookVOLS", "022.BookVOLS"),
      format: "metadata-only",
      official_catalog_url: "",
      rights_status: "unknown",
      rights_evidence_url: "",
      redistribution_permission: "no",
      attribution_status: attributionConflict ? "attribution_review" : "unverified",
      review_status: attributionConflict ? "attribution_review" : "rights_review",
      owner_review_notes: notes
    };
    rows.push(HEADERS.map(key => csv(row[key] ?? "")));
  }
  fs.writeFileSync(output, rows.map(row => Array.isArray(row) ? row.join(",") : row).join("\n") + "\n", "utf8");
  console.log(JSON.stringify({
    input,
    output,
    records_prepared: rows.length - 1,
    files_downloaded: 0,
    database_writes: 0,
    published: 0,
    rights_approved: 0
  }, null, 2));
}
try { main(); }
catch (error) { console.error(error.message); process.exitCode = 2; }
