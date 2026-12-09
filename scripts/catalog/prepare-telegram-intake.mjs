#!/usr/bin/env node
/**
 * Prepare Telegram Desktop JSON exports for Qayyum's existing catalog-import API.
 *
 * This is a metadata intake utility only:
 * - Does not connect to Telegram or fetch links.
 * - Does not send messages.
 * - Does not upload files or write to the database.
 * - Does not imply copyright permission or malware clearance.
 *
 * Usage:
 *   node scripts/catalog/prepare-telegram-intake.mjs result.json stage-payload.json [files-manifest.json]
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createReadStream } from "node:fs";

const SOURCE_CODE = "SRC008";
const BOOK_TERMS = /(?:كتاب|كتب|مكتبة|موسوعة|مجموعة|ديوان|رسالة|مجلد|رواية|مراجع|book|ebook|e-book|volume|tome)/iu;
const SUPPORTED_EXTENSIONS = new Set([".pdf", ".epub"]);

function textOf(value) {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(part => {
    if (typeof part === "string") return part;
    if (part && typeof part === "object") return String(part.text ?? part.href ?? "");
    return "";
  }).join("");
  return "";
}

function normalize(value) {
  return String(value ?? "").normalize("NFKC").toLocaleLowerCase("ar")
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[أإآ]/g, "ا").replace(/ى/g, "ي")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function safeNumber(value) {
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= 0 ? number : null;
}

function extractUrls(message, body) {
  const found = new Set();
  for (const entity of Array.isArray(message.text_entities) ? message.text_entities : []) {
    if (entity && typeof entity === "object" && (entity.type === "text_link" || entity.href)) {
      const url = String(entity.href ?? entity.url ?? "").trim();
      if (/^https?:\/\//i.test(url)) found.add(url);
    }
  }
  for (const match of body.matchAll(/https?:\/\/[^\s<>"'\])}]+/giu)) {
    const url = match[0].replace(/[.,!?؛،:]+$/u, "");
    if (url) found.add(url);
  }
  return [...found];
}

function chatsFromExport(root) {
  if (Array.isArray(root?.messages)) return [root];
  const list = root?.chats?.list ?? root?.chats;
  if (Array.isArray(list)) return list.filter(chat => Array.isArray(chat?.messages));
  throw new Error("Unsupported Telegram export: expected messages[] or chats.list[].messages[].");
}

function attachmentOf(message) {
  const media = message.media && typeof message.media === "object" ? message.media : {};
  const document = message.document && typeof message.document === "object" ? message.document : {};
  const rawPath = message.file ?? media.file ?? document.file ?? message.media_file ?? "";
  const filePath = typeof rawPath === "string" ? rawPath : String(rawPath?.path ?? rawPath?.name ?? "");
  const rawName = message.file_name ?? media.file_name ?? document.file_name ??
    (typeof rawPath === "object" ? rawPath.name : "") ?? path.basename(filePath);
  const fileName = String(rawName || path.basename(filePath) || "").trim();
  const ext = path.extname(fileName || filePath).toLowerCase();
  const mimeType = String(message.mime_type ?? media.mime_type ?? document.mime_type ?? "");
  const format = ext === ".pdf" || /application\/pdf/i.test(mimeType) ? "pdf" :
    ext === ".epub" || /application\/epub\+zip/i.test(mimeType) ? "epub" : null;
  if (!format) return null;
  return {
    filePath,
    fileName: fileName || (format === "pdf" ? "unknown.pdf" : "unknown.epub"),
    format,
    mimeType: mimeType || (format === "pdf" ? "application/pdf" : "application/epub+zip"),
    sizeBytes: safeNumber(message.file_size ?? media.file_size ?? document.file_size ?? message.size)
  };
}

function titleFromMessage(message, attachment, body) {
  if (attachment) return path.basename(attachment.fileName, path.extname(attachment.fileName)).trim().slice(0, 500);
  const line = body.split(/\r?\n/u).map(part => part.trim()).find(Boolean) ?? "";
  return line.replace(/https?:\/\/\S+/giu, "").replace(/^[\p{P}\p{S}\s]+/u, "").trim().slice(0, 500);
}

function publicMessageUrl(chat, messageId) {
  const username = String(chat.username ?? chat.public_username ?? "").replace(/^@/u, "").trim();
  if (!username || !messageId) return "";
  return `https://t.me/${username}/${messageId}`;
}

async function safeLocalFile(baseDir, relativePath) {
  if (!relativePath || path.isAbsolute(relativePath)) return { available: false, sizeBytes: null, sha256: null };
  const base = await fs.promises.realpath(baseDir);
  const candidate = path.resolve(base, relativePath);
  if (!candidate.startsWith(base + path.sep)) return { available: false, sizeBytes: null, sha256: null };
  try {
    const real = await fs.promises.realpath(candidate);
    if (!real.startsWith(base + path.sep)) return { available: false, sizeBytes: null, sha256: null };
    const stat = await fs.promises.stat(real);
    if (!stat.isFile()) return { available: false, sizeBytes: null, sha256: null };
    const hash = crypto.createHash("sha256");
    await new Promise((resolve, reject) => {
      const stream = createReadStream(real);
      stream.on("data", chunk => hash.update(chunk));
      stream.on("error", reject);
      stream.on("end", resolve);
    });
    return { available: true, sizeBytes: stat.size, sha256: hash.digest("hex") };
  } catch {
    return { available: false, sizeBytes: null, sha256: null };
  }
}

async function main() {
  const [input, output, manifestArg] = process.argv.slice(2);
  if (!input || !output) {
    console.error("Usage: node scripts/catalog/prepare-telegram-intake.mjs <result.json> <stage-payload.json> [files-manifest.json]");
    process.exitCode = 2;
    return;
  }

  const absoluteInput = path.resolve(input);
  const baseDir = path.dirname(absoluteInput);
  const root = JSON.parse(fs.readFileSync(absoluteInput, "utf8").replace(/^\uFEFF/u, ""));
  const chats = chatsFromExport(root);
  const records = [];
  const files = [];
  const seen = new Set();
  let skipped = 0;
  let missingMessageIds = 0;

  for (const chat of chats) {
    const chatId = String(chat.id ?? chat.chat_id ?? chat.peer_id ?? "").trim();
    if (!chatId) throw new Error("A chat export is missing its stable id.");
    const chatName = String(chat.name ?? chat.title ?? "").slice(0, 240);
    const messages = Array.isArray(chat.messages) ? chat.messages : [];

    for (const message of messages) {
      if (!message || typeof message !== "object") { skipped++; continue; }
      const messageId = String(message.id ?? message.message_id ?? "").trim();
      if (!messageId) { missingMessageIds++; skipped++; continue; }

      const body = [textOf(message.text), textOf(message.caption)].filter(Boolean).join("\n").slice(0, 12000);
      const urls = extractUrls(message, body);
      const attachment = attachmentOf(message);
      const linkedBookCandidate = !attachment && urls.length > 0 && BOOK_TERMS.test(body);
      if (!attachment && !linkedBookCandidate) { skipped++; continue; }

      const sourceRecordId = `telegram:${chatId}:${messageId}`;
      if (seen.has(sourceRecordId)) { skipped++; continue; }
      seen.add(sourceRecordId);

      const title = titleFromMessage(message, attachment, body);
      if (title.length < 2) { skipped++; continue; }

      const postUrl = publicMessageUrl(chat, messageId);
      const local = attachment
        ? await safeLocalFile(baseDir, attachment.filePath)
        : { available: false, sizeBytes: null, sha256: null };
      const messageDate = String(message.date ?? message.date_unixtime ?? "");
      const explicitAuthor = String(message.book_author ?? message.author_name ?? "").trim();

      const raw = {
        source_platform: "telegram",
        ingestion_method: "telegram_desktop_json_export",
        chat_id: chatId,
        chat_name: chatName,
        chat_username: String(chat.username ?? chat.public_username ?? ""),
        message_id: messageId,
        message_date: messageDate,
        source_post_url: postUrl || null,
        discovered_links: urls,
        candidate_kind: attachment ? "document_attachment" : "book_link_post",
        attachment: attachment ? {
          filename: attachment.fileName,
          format: attachment.format,
          mime_type: attachment.mimeType,
          declared_size_bytes: attachment.sizeBytes,
          relative_path: attachment.filePath || null,
          local_file_available: local.available,
          local_file_size_bytes: local.sizeBytes,
          local_sha256: local.sha256,
          malware_scan_status: "not_scanned"
        } : null,
        message_text_excerpt: body,
        title_basis: attachment ? "filename_candidate" : "message_first_line_candidate",
        author_basis: explicitAuthor ? "explicit_export_metadata" : "not_provided",
        rights_status: "unknown",
        rehosting_allowed: false,
        rights_evidence_required: true,
        attribution_review_required: true,
        scholarly_review_required: true,
        discovery_source_is_private_provenance: true
      };

      const record = {
        sourceRecordId,
        title,
        raw
      };
      if (postUrl) record.sourceRecordUrl = postUrl;
      if (explicitAuthor) record.author = explicitAuthor.slice(0, 300);
      records.push(record);

      if (attachment) {
        files.push({
          sourceRecordId,
          chatId,
          messageId,
          titleCandidate: title,
          fileName: attachment.fileName,
          format: attachment.format,
          mimeType: attachment.mimeType,
          declaredSizeBytes: attachment.sizeBytes,
          localPath: attachment.filePath || null,
          localFileAvailable: local.available,
          localFileSizeBytes: local.sizeBytes,
          localSha256: local.sha256,
          malwareScanStatus: "not_scanned",
          rightsStatus: "unknown",
          rehostingAllowed: false
        });
      }
    }
  }

  const batchName = `Telegram metadata intake ${new Date().toISOString().slice(0, 10)}`;
  const payload = {
    sourceCode: SOURCE_CODE,
    batchName,
    records: records.map(record => ({
      sourceRecordId: record.sourceRecordId,
      ...(record.sourceRecordUrl ? { sourceRecordUrl: record.sourceRecordUrl } : {}),
      title: record.title,
      ...(record.author ? { author: record.author } : {}),
      raw: record.raw
    }))
  };
  const manifestPath = path.resolve(manifestArg || output.replace(/\.json$/iu, "") + ".files.json");
  fs.writeFileSync(output, JSON.stringify(payload, null, 2) + "\n", "utf8");
  fs.writeFileSync(manifestPath, JSON.stringify({
    sourceCode: SOURCE_CODE,
    batchName,
    files,
    summary: {
      recordsPrepared: records.length,
      documentAttachments: files.length,
      localFilesFound: files.filter(file => file.localFileAvailable).length,
      exactDuplicateMessagesSkipped: skipped,
      messagesMissingIds: missingMessageIds,
      filesDownloaded: 0,
      databaseWrites: 0,
      filesUploaded: 0,
      filesMalwareScanned: 0,
      rightsApproved: 0,
      recordsPublished: 0
    }
  }, null, 2) + "\n", "utf8");

  console.log(JSON.stringify({
    sourceCode: SOURCE_CODE,
    stagePayload: output,
    filesManifest: manifestPath,
    recordsPrepared: records.length,
    documentAttachments: files.length,
    localFilesFound: files.filter(file => file.localFileAvailable).length,
    skippedMessages: skipped,
    messagesMissingIds: missingMessageIds,
    databaseWrites: 0,
    fileUploads: 0,
    malwareScans: 0,
    rightsApprovals: 0,
    publication: 0
  }, null, 2));
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 2;
});
