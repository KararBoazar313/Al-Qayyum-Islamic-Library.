import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const script = new URL("../scripts/catalog/prepare-telegram-intake.mjs", import.meta.url);

function runFixture(exportData) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "qayyum-telegram-"));
  const input = path.join(dir, "result.json");
  const output = path.join(dir, "stage-payload.json");
  fs.writeFileSync(input, JSON.stringify(exportData));
  const result = spawnSync(process.execPath, [script.pathname, input, output], { encoding: "utf8" });
  return { dir, output, result };
}

test("prepares PDF and EPUB candidates for the existing SRC033 staging API", () => {
  const fixture = runFixture({
    id: 155500,
    name: "Books Channel",
    type: "public_channel",
    username: "books_channel",
    messages: [
      {
        id: 41,
        type: "message",
        date: "2026-12-01T10:00:00",
        from: "Channel admin",
        text: "📚 عنوان الكتاب\nرابط الفهرس https://example.org/catalog/41",
        file: "files/example-book.pdf",
        file_size: 12345,
        mime_type: "application/pdf"
      },
      {
        id: 42,
        type: "message",
        text: "كتاب آخر متاح هنا https://example.org/book/42"
      },
      {
        id: 43,
        type: "message",
        text: "صورة غلاف",
        file: "files/cover.jpg",
        mime_type: "image/jpeg"
      },
      {
        id: 44,
        type: "message",
        text: "نسخة إلكترونية",
        file: "files/another-book.epub",
        mime_type: "application/epub+zip"
      },
      {
        id: 41,
        type: "message",
        text: "Duplicate message id",
        file: "files/duplicate.pdf"
      }
    ]
  });

  assert.equal(fixture.result.status, 0, fixture.result.stderr);
  const payload = JSON.parse(fs.readFileSync(fixture.output, "utf8"));
  assert.equal(payload.sourceCode, "SRC033");
  assert.equal(payload.records.length, 3);
  assert.equal(payload.records[0].sourceRecordId, "telegram:155500:41");
  assert.equal(payload.records[0].sourceRecordUrl, "https://t.me/books_channel/41");
  assert.equal(payload.records[0].title, "example-book");
  assert.equal(payload.records[0].author, undefined, "uploader must not be inferred as book author");
  assert.equal(payload.records[0].raw.rights_status, "unknown");
  assert.equal(payload.records[0].raw.rehosting_allowed, false);
  assert.equal(payload.records[0].raw.attachment.malware_scan_status, "not_scanned");
  assert.equal(payload.records[1].sourceRecordId, "telegram:155500:42");
  assert.equal(payload.records[1].raw.candidate_kind, "book_link_post");
  assert.equal(payload.records[2].raw.attachment.format, "epub");
});

test("supports a multi-chat Telegram export and never invents private message URLs", () => {
  const fixture = runFixture({
    chats: { list: [
      { id: 1001, name: "Private archive", type: "private_group", messages: [
        { id: 7, text: "ملف", file: "docs/work.pdf" }
      ]}
    ]}
  });
  assert.equal(fixture.result.status, 0, fixture.result.stderr);
  const payload = JSON.parse(fs.readFileSync(fixture.output, "utf8"));
  assert.equal(payload.records.length, 1);
  assert.equal(payload.records[0].sourceRecordId, "telegram:1001:7");
  assert.equal(payload.records[0].sourceRecordUrl, undefined);
});

test("rejects malformed or unsupported exports without producing a stage payload", () => {
  const fixture = runFixture({ name: "not an export" });
  assert.equal(fixture.result.status, 2);
  assert.match(fixture.result.stderr, /Unsupported Telegram export/);
  assert.equal(fs.existsSync(fixture.output), false);
});

test("does not mark an attachment as locally present when its path escapes the export directory", () => {
  const fixture = runFixture({
    id: 123,
    messages: [{ id: 9, text: "Book", file: "../outside.pdf", mime_type: "application/pdf" }]
  });
  assert.equal(fixture.result.status, 0, fixture.result.stderr);
  const payload = JSON.parse(fs.readFileSync(fixture.output, "utf8"));
  assert.equal(payload.records[0].raw.attachment.local_file_available, false);
  assert.equal(payload.records[0].raw.attachment.local_sha256, null);
});
