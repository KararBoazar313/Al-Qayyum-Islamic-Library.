#!/usr/bin/env python3
"""Convert the reviewed OpenITI metadata snapshot into the canonical Qayyum CSV staging format.
No network access, no book-text downloads, no rights inference, and no database writes.
"""
import argparse, csv, hashlib, json
from pathlib import Path

FIELDS = ["record_id","title_ar","title_original","title_alt","author_name","author_death_year_hijri","editor","translator","publisher","publication_place","publication_year","edition","volume_count","language","school_family","madhhab","subject_main","subject_sub","book_type","period","manuscript_or_print","isbn","oclc","openiti_uri","archive_identifier","catalogue_record_url","full_text_url","pdf_url","file_format","access_status","license","source_id","source_record_id","verification_status","duplicate_group_id","notes"]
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
        row = {k:"" for k in FIELDS}
        row.update({
            "record_id": f"openiti:{version}",
            "title_ar": title,
            "title_original": title,
            "author_name": author,
            "language": item.get("language", ""),
            "school_family": family,
            "madhhab": tradition,
            "subject_main": item.get("subject", ""),
            "openiti_uri": version,
            "catalogue_record_url": "https://kitab-project.org/explore/",
            "access_status": "metadata_only",
            "license": "",
            "source_id": "SRC001",
            "source_record_id": version,
            "verification_status": "Unverified",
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
