#!/usr/bin/env python3
"""Discover bibliographic metadata only; never downloads files, asserts rights, or publishes records."""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

FIELDS = [
    "record_id", "title_ar", "title_original", "title_alt", "author_name",
    "author_death_year_hijri", "editor", "translator", "publisher",
    "publication_place", "publication_year", "edition", "volume_count",
    "language", "school_family", "madhhab", "subject_main", "subject_sub",
    "book_type", "period", "manuscript_or_print", "isbn", "oclc",
    "openiti_uri", "archive_identifier", "catalogue_record_url",
    "full_text_url", "pdf_url", "file_format", "access_status", "license",
    "source_id", "source_record_id", "verification_status",
    "duplicate_group_id", "notes",
]
ARABIC_RE = re.compile(r"[\u0600-\u06ff]")
USER_AGENT = "QayyumLibraryMetadataResearch/1.0 (metadata-only; contact: repository maintainers)"


def text_value(value):
    if value is None:
        return ""
    if isinstance(value, list):
        return "; ".join(text_value(v) for v in value if v not in (None, ""))
    if isinstance(value, dict):
        return text_value(value.get("key") or value.get("name") or value.get("value") or "")
    return str(value).strip()


def languages(value):
    values = value if isinstance(value, list) else [value]
    cleaned = []
    for item in values:
        item = text_value(item).rstrip("/").split("/")[-1]
        if item and item not in cleaned:
            cleaned.append(item)
    return ";".join(cleaned)


def fetch_json(url, timeout=25):
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                return json.loads(response.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            if exc.code not in (429, 500, 502, 503, 504) or attempt == 3:
                raise
            retry_after = exc.headers.get("Retry-After")
            delay = min(float(retry_after), 30) if retry_after and retry_after.isdigit() else 2 ** attempt
            time.sleep(delay)
        except (urllib.error.URLError, TimeoutError):
            if attempt == 3:
                raise
            time.sleep(2 ** attempt)
    raise RuntimeError("metadata source did not return a response")


def normalize_record(source, query, raw, snapshot_sha256):
    if source == "openlibrary":
        source_id = "SRC007"
        source_record_id = text_value(raw.get("key"))
        title = text_value(raw.get("title"))
        authors = text_value(raw.get("author_name") or raw.get("author"))
        langs = languages(raw.get("language"))
        url = "https://openlibrary.org" + source_record_id if source_record_id.startswith("/") else ""
        year = text_value(raw.get("first_publish_year"))
        isbn = text_value(raw.get("isbn"))
        subject_values = raw.get("subject") or []
        if not isinstance(subject_values, list):
            subject_values = [subject_values]
        subjects = text_value(subject_values[:8])
    elif source == "archive":
        source_id = "SRC003"
        source_record_id = text_value(raw.get("identifier"))
        title = text_value(raw.get("title"))
        authors = text_value(raw.get("creator"))
        langs = languages(raw.get("language"))
        url = "https://archive.org/details/" + source_record_id if source_record_id else ""
        year = text_value(raw.get("year"))
        isbn = ""
        subject_values = raw.get("subject") or []
        if not isinstance(subject_values, list):
            subject_values = [subject_values]
        subjects = text_value(subject_values[:8])
    else:
        raise ValueError("unsupported source")

    if not source_record_id or not title:
        return None

    row = {field: "" for field in FIELDS}
    row.update({
        "record_id": f"{source_id}:{source_record_id}",
        "title_ar": title if ARABIC_RE.search(title) else "",
        "title_original": title,
        "author_name": authors,
        "publication_year": year,
        "language": langs,
        "subject_main": subjects,
        "isbn": isbn,
        "catalogue_record_url": url,
        "access_status": "metadata_only",
        "license": "",
        "source_id": source_id,
        "source_record_id": source_record_id,
        "verification_status": "unverified",
        "notes": (
            f"Metadata discovery only; query={query!r}; "
            f"source_snapshot_sha256={snapshot_sha256}. "
            "Author, school affiliation, edition identity, and item-level rights require review."
        ),
    })
    return row


def openlibrary_records(query, limit, max_pages):
    page_size = min(100, limit)
    offset = 0
    collected = []
    while len(collected) < limit and (offset // page_size) < max_pages:
        params = {
            "q": query,
            "limit": min(page_size, limit - len(collected)),
            "offset": offset,
            "fields": "key,title,author_name,first_publish_year,language,subject,isbn",
        }
        url = "https://openlibrary.org/search.json?" + urllib.parse.urlencode(params)
        payload = fetch_json(url)
        docs = payload.get("docs") or []
        if not docs:
            break
        collected.extend(("openlibrary", query, doc) for doc in docs)
        offset += len(docs)
        num_found = payload.get("numFound")
        if num_found is not None and offset >= int(num_found):
            break
    return collected


def archive_records(query, limit, max_pages):
    page_size = min(100, limit)
    collected = []
    for page in range(1, max_pages + 1):
        if len(collected) >= limit:
            break
        params = [
            ("q", query),
            ("fl[]", "identifier"), ("fl[]", "title"), ("fl[]", "creator"),
            ("fl[]", "year"), ("fl[]", "language"), ("fl[]", "subject"),
            ("rows", str(min(page_size, limit - len(collected)))),
            ("page", str(page)), ("output", "json"),
        ]
        url = "https://archive.org/advancedsearch.php?" + urllib.parse.urlencode(params)
        payload = fetch_json(url)
        response = payload.get("response") or {}
        docs = response.get("docs") or []
        if not docs:
            break
        collected.extend(("archive", query, doc) for doc in docs)
        if page * page_size >= int(response.get("numFound") or 0):
            break
    return collected[:limit]


def discover(queries, source, limit, max_pages, delay):
    results = []
    sources = ("openlibrary", "archive") if source == "both" else (source,)
    for query in queries:
        for source_name in sources:
            batch = openlibrary_records(query, limit, max_pages) if source_name == "openlibrary" else archive_records(query, limit, max_pages)
            results.extend(batch)
            if delay:
                time.sleep(delay)
    return results


def write_outputs(records, csv_path, raw_path):
    seen = set()
    normalized = []
    raw_lines = []
    for source, query, raw in records:
        raw_bytes = json.dumps(raw, ensure_ascii=False, sort_keys=True).encode("utf-8")
        digest = hashlib.sha256(raw_bytes).hexdigest()
        row = normalize_record(source, query, raw, digest)
        if row is None:
            continue
        identity = (row["source_id"], row["source_record_id"])
        if identity in seen:
            continue
        seen.add(identity)
        normalized.append(row)
        raw_lines.append(json.dumps({
            "source": source, "query": query, "source_record_id": row["source_record_id"],
            "snapshot_sha256": digest, "raw": raw,
        }, ensure_ascii=False))

    with Path(csv_path).open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=FIELDS, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(normalized)
    with Path(raw_path).open("w", encoding="utf-8") as handle:
        handle.write("\n".join(raw_lines))
        if raw_lines:
            handle.write("\n")
    return len(normalized)


def main(argv=None):
    parser = argparse.ArgumentParser(description="Metadata-only discovery from Open Library and Internet Archive.")
    parser.add_argument("--queries-file", required=True, help="UTF-8 text file: one search phrase per line.")
    parser.add_argument("--source", choices=("openlibrary", "archive", "both"), default="both")
    parser.add_argument("--limit-per-query", type=int, default=50)
    parser.add_argument("--max-pages", type=int, default=2)
    parser.add_argument("--delay", type=float, default=1.0)
    parser.add_argument("--out", default="catalog-discovery.csv")
    parser.add_argument("--raw", default="catalog-discovery-raw.jsonl")
    args = parser.parse_args(argv)
    if not 1 <= args.limit_per_query <= 500 or not 1 <= args.max_pages <= 20 or args.delay < 0:
        parser.error("limits must be bounded: limit 1..500, pages 1..20, delay >= 0")
    queries = [line.strip() for line in Path(args.queries_file).read_text(encoding="utf-8-sig").splitlines()
               if line.strip() and not line.lstrip().startswith("#")]
    if not queries:
        parser.error("queries file contains no search phrases")
    records = discover(queries, args.source, args.limit_per_query, args.max_pages, args.delay)
    count = write_outputs(records, args.out, args.raw)
    print(json.dumps({
        "queries": len(queries), "source": args.source, "records_discovered": len(records),
        "unique_records_written": count, "published": False, "files_downloaded": 0,
        "rights_assumed": False, "csv": args.out, "raw_jsonl": args.raw,
    }, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
