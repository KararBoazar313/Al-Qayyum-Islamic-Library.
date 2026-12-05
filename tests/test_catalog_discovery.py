import csv
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from tools import discover_catalog_metadata as discovery


class CatalogDiscoveryTests(unittest.TestCase):
    def test_openlibrary_record_is_metadata_only_and_unverified(self):
        row = discovery.normalize_record(
            "openlibrary", "الكافي",
            {"key": "/works/OL123W", "title": "الكافي", "author_name": ["محمد بن يعقوب الكليني"],
             "language": ["/languages/ara"], "first_publish_year": 940, "isbn": ["123"]},
            "abc123",
        )
        self.assertEqual(row["source_id"], "SRC007")
        self.assertEqual(row["source_record_id"], "/works/OL123W")
        self.assertEqual(row["title_ar"], "الكافي")
        self.assertEqual(row["access_status"], "metadata_only")
        self.assertEqual(row["verification_status"], "unverified")
        self.assertEqual(row["license"], "")
        self.assertEqual(row["school_family"], "")
        self.assertEqual(row["pdf_url"], "")

    def test_archive_record_does_not_claim_rights_or_school(self):
        row = discovery.normalize_record(
            "archive", "hadith",
            {"identifier": "sample-book", "title": "Book", "creator": "Author",
             "language": ["Arabic"], "year": "1920"},
            "def456",
        )
        self.assertEqual(row["source_id"], "SRC003")
        self.assertEqual(row["catalogue_record_url"], "https://archive.org/details/sample-book")
        self.assertEqual(row["access_status"], "metadata_only")
        self.assertEqual(row["verification_status"], "unverified")
        self.assertEqual(row["license"], "")
        self.assertEqual(row["madhhab"], "")

    def test_missing_stable_identifier_or_title_is_skipped(self):
        self.assertIsNone(discovery.normalize_record("archive", "q", {"title": "No ID"}, "x"))
        self.assertIsNone(discovery.normalize_record("openlibrary", "q", {"key": "/works/1"}, "x"))

    def test_output_deduplicates_by_source_identity_and_preserves_raw_snapshot(self):
        with tempfile.TemporaryDirectory() as temp:
            csv_path = Path(temp) / "records.csv"
            raw_path = Path(temp) / "raw.jsonl"
            record = {"key": "/works/OL1W", "title": "كتاب", "author_name": ["مؤلف"]}
            count = discovery.write_outputs(
                [("openlibrary", "كتاب", record), ("openlibrary", "كتاب", record)],
                csv_path, raw_path,
            )
            self.assertEqual(count, 1)
            with csv_path.open(encoding="utf-8-sig", newline="") as handle:
                rows = list(csv.DictReader(handle))
            self.assertEqual(len(rows), 1)
            self.assertEqual(rows[0]["verification_status"], "unverified")
            raw_rows = [json.loads(line) for line in raw_path.read_text(encoding="utf-8").splitlines()]
            self.assertEqual(len(raw_rows), 1)
            self.assertEqual(raw_rows[0]["raw"]["key"], "/works/OL1W")
            self.assertEqual(len(raw_rows[0]["snapshot_sha256"]), 64)

    def test_openlibrary_pagination_is_bounded_and_uses_metadata_fields(self):
        payloads = [
            {"numFound": 2, "docs": [{"key": "/works/1", "title": "A"}]},
            {"numFound": 2, "docs": [{"key": "/works/2", "title": "B"}]},
        ]
        with patch.object(discovery, "fetch_json", side_effect=payloads) as mocked:
            records = discovery.openlibrary_records("test", 2, 2)
        self.assertEqual(len(records), 2)
        self.assertEqual(mocked.call_count, 2)
        self.assertTrue(all(item[0] == "openlibrary" for item in records))


if __name__ == "__main__":
    unittest.main()
