#!/usr/bin/env python3
"""Convert the OpenITI metadata snapshot into Qayyum CSV staging.
Source headers are provenance only; no rights inference, text download, or DB write.
"""
import argparse, csv, hashlib, json
from pathlib import Path

FIELDS = [
    "record_id","title_ar","title_original","title_alt","author_name",
    "author_death_year_hijri","editor","translator","publisher","publication_place",
    "publication_year","edition","volume_count","language","school_family","madhhab",
    "subject_main","subject_sub","book_type","period","manuscript_or_print","isbn","oclc",
    "openiti_uri","archive_identifier","catalogue_record_url","full_text_url","pdf_url",
    "file_format","access_status","rights_status","rehosting_allowed","license",
    "source_id","source_record_id","verification_status","duplicate_group_id","notes",
    "openiti_repository","openiti_file_path","openiti_file_blob_sha","openiti_sort_field",
    "openiti_book_uri","openiti_library_uri","openiti_author_name",
    "openiti_author_born_hijri","openiti_author_died_hijri","openiti_book_title",
    "openiti_book_subject","openiti_volume_count","openiti_reader_url",
    "openiti_edition_editor","openiti_edition_number","openiti_publisher_raw",
    "openiti_publication_place","openiti_publication_year",
    "author_attribution_review_required","attribution_review_note"
]
FAMILY = {"إمامي اثنا عشري":"Shi'i","إسماعيلي":"Ismaili","حنفي":"Sunni","مالكي":"Sunni","شافعي":"Sunni","حنبلي":"Sunni"}

def convert(source):
    raw = source.read_bytes()
    digest = hashlib.sha256(raw).hexdigest()
    data = json.loads(raw.decode("utf-8-sig"))
    records = data.get("records")
    if not isinstance(records, list):
        raise ValueError("snapshot must contain a records array")
    rows, raw_lines = [], []
    seen = set()
    for i, item in enumerate(records, 1):
        title, author, version = item.get("work_title"), item.get("author"), item.get("version_uri")
        if not all(isinstance(x, str) and x.strip() for x in (title, author, version)):
            raise ValueError(f"record {i}: work_title, author and version_uri are required")
        if version in seen:
            raise ValueError(f"record {i}: duplicate version_uri {version}")
        seen.add(version)
        tradition = str(item.get("tradition", ""))
        family = next((v for k,v in FAMILY.items() if tradition.startswith(k)), "Comparative/Unassigned")
        source_meta = item.get("source_metadata") or {}
        header = source_meta.get("openiti_header") or {}
        def h(*keys):
            for key in keys:
                value = header.get(key)
                if value not in (None, ""):
                    return str(value)
            return ""
        review_required = item.get("attribution_review_required") is True
        row = {k:"" for k in FIELDS}
        row.update({
            "record_id": f"openiti:{version}",
            "title_ar": title,
            "title_original": title,
            # Keep the staging snapshot attribution unchanged when the source header differs.
            "author_name": author,
            "language": item.get("language", ""),
            "school_family": family,
            "madhhab": tradition,
            "subject_main": item.get("subject", ""),
            "openiti_uri": version,
            "catalogue_record_url": "https://kitab-project.org/explore/",
            "access_status": "metadata_only",
            "rights_status": item.get("rights_status", "metadata_only"),
            "rehosting_allowed": "true" if item.get("rehosting_allowed") is True else "false",
            "license": "",
            "source_id": "SRC001",
            "source_record_id": version,
            "verification_status": "Unverified",
            "openiti_repository": source_meta.get("repository", ""),
            "openiti_file_path": source_meta.get("file_path", ""),
            "openiti_file_blob_sha": source_meta.get("file_blob_sha", ""),
            "openiti_sort_field": h("000.SortField"),
            "openiti_book_uri": h("000.BookURI"),
            "openiti_library_uri": h("019.LibURI", "030.LibURI"),
            "openiti_author_name": h("001.AuthorNAME", "010.AuthorNAME"),
            "openiti_author_born_hijri": h("004.AuthorBORN", "011.AuthorBORN"),
            "openiti_author_died_hijri": h("006.AuthorDIED", "011.AuthorDIED"),
            "openiti_book_title": h("010.BookTITLE", "020.BookTITLE"),
            "openiti_book_subject": h("021.BookSUBJ", "015.BookGENRE"),
            "openiti_volume_count": h("014.BookVOLS", "022.BookVOLS"),
            "openiti_reader_url": h("031.LibREADONLINE"),
            "openiti_edition_editor": h("040.EdEDITOR"),
            "openiti_edition_number": h("041.EdNUMBER", "041.EdNumber"),
            "openiti_publisher_raw": h("013.EdPUBLISHER", "043.EdPUBLISHER"),
            "openiti_publication_place": h("044.EdPLACE"),
            "openiti_publication_year": h("045.EdYEAR"),
            "author_attribution_review_required": "true" if review_required else "false",
            "attribution_review_note": item.get("attribution_review_note", ""),
            "notes": "Metadata staging only; rights_status=metadata_only; rehosting_allowed=false; no full-text or PDF imported. "
                     + str(item.get("notes", "")) + f" | snapshot_sha256={digest}"
        })
        rows.append(row)
        raw_lines.append(json.dumps({"source":"OpenITI/KITAB","snapshot_sha256":digest,"record":item},ensure_ascii=False))
    return rows, raw_lines, digest

def main():
    p=argparse.ArgumentParser()
    p.add_argument("snapshot",type=Path)
    p.add_argument("--out",required=True,type=Path)
    p.add_argument("--raw",required=True,type=Path)
    a=p.parse_args()
    rows, raw_lines, digest=convert(a.snapshot)
    a.out.parent.mkdir(parents=True,exist_ok=True)
    a.raw.parent.mkdir(parents=True,exist_ok=True)
    with a.out.open("w",encoding="utf-8-sig",newline="") as f:
        w=csv.DictWriter(f,fieldnames=FIELDS);w.writeheader();w.writerows(rows)
    a.raw.write_text("\n".join(raw_lines)+("\n" if raw_lines else ""),encoding="utf-8")
    print(json.dumps({"records":len(rows),"source_sha256":digest,"csv":str(a.out),"raw":str(a.raw),"database_written":False,"files_imported":False,"public_download_enabled":False},ensure_ascii=False))
if __name__=="__main__": main()
