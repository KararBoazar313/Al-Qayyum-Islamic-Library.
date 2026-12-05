import csv, json, re, subprocess, sys, tempfile, unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
class OpenITIStagingTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory(); self.d=Path(self.tmp.name)
  self.snapshot=ROOT/'data/catalog/pilot-openiti-metadata-2026-12-03.json'
 def tearDown(self): self.tmp.cleanup()
 def run_adapter(self,source=None):
  source=source or self.snapshot
  out=self.d/'batch.csv'; raw=self.d/'raw.jsonl'
  p=subprocess.run([sys.executable,str(ROOT/'tools/openiti_json_to_staging.py'),str(source),'--out',str(out),'--raw',str(raw)],capture_output=True,text=True)
  return p,out,raw
 def read_rows(self,path):
  with path.open(encoding='utf-8-sig',newline='') as f:return list(csv.DictReader(f))
 def test_snapshot_converts_all_eight_as_metadata_only(self):
  p,out,raw=self.run_adapter()
  self.assertEqual(p.returncode,0,p.stderr)
  rows=self.read_rows(out)
  self.assertEqual(len(rows),8)
  self.assertTrue(all(r['source_id']=='SRC001' and r['verification_status']=='Unverified' and r['access_status']=='metadata_only' and r['rights_status']=='metadata_only' and r['rehosting_allowed']=='false' and not r['license'] for r in rows))
  self.assertTrue(all(r['source_record_id']==r['openiti_uri'] for r in rows))
  self.assertTrue(all(re.fullmatch(r'[0-9a-f]{40}',r['openiti_file_blob_sha']) for r in rows))
  self.assertEqual(len(raw.read_text(encoding='utf8').splitlines()),8)
 def test_source_headers_enrich_edition_metadata_without_approving_rights(self):
  p,out,_=self.run_adapter(); self.assertEqual(p.returncode,0,p.stderr)
  rows={r['title_ar']:r for r in self.read_rows(out)}
  self.assertEqual(rows['الكافي']['openiti_volume_count'],'8')
  self.assertIn('دار الكتب الإسلامية',rows['الكافي']['openiti_publisher_raw'])
  self.assertEqual(rows['المبسوط']['openiti_volume_count'],'30')
  self.assertEqual(rows['بدائع الصنائع في ترتيب الشرائع']['openiti_publication_year'],'1982')
  self.assertEqual(rows['الأم']['openiti_edition_number'],'الثانية')
  self.assertTrue(all(r['rights_status']=='metadata_only' and r['rehosting_allowed']=='false' and not r['full_text_url'] and not r['pdf_url'] for r in rows.values()))
 def test_attribution_conflicts_are_explicit_and_unresolved(self):
  p,out,_=self.run_adapter(); self.assertEqual(p.returncode,0,p.stderr)
  rows={r['title_ar']:r for r in self.read_rows(out)}
  nahj=rows['نهج البلاغة']
  self.assertEqual(nahj['author_name'],'الشريف الرضي')
  self.assertEqual(nahj['openiti_author_name'],'خطب الإمام علي (ع)')
  self.assertEqual(nahj['author_attribution_review_required'],'true')
  mudawwana=rows['المدونة الكبرى']
  self.assertIn('SahnunIbnSacid',mudawwana['openiti_file_path'])
  self.assertIn('MalikIbnAnas',mudawwana['openiti_book_uri'])
  self.assertEqual(mudawwana['author_name'],'سحنون بن سعيد (وفق Author ID في URI)')
  self.assertEqual(mudawwana['openiti_author_name'],'مالك بن أنس')
  self.assertEqual(mudawwana['author_attribution_review_required'],'true')
 def test_school_families_are_conservative(self):
  p,out,_=self.run_adapter(); self.assertEqual(p.returncode,0,p.stderr)
  rows={r['title_ar']:r for r in self.read_rows(out)}
  self.assertEqual(rows['الكافي']['school_family'],"Shi'i")
  self.assertEqual(rows['المبسوط']['school_family'],"Sunni")
 def test_duplicate_version_uri_rejected(self):
  data=json.loads(self.snapshot.read_text(encoding='utf8'))
  data['records'].append(dict(data['records'][0]))
  bad=self.d/'duplicate.json';bad.write_text(json.dumps(data,ensure_ascii=False),encoding='utf8')
  p,_,_=self.run_adapter(bad)
  self.assertNotEqual(p.returncode,0)
 def test_missing_version_uri_rejected(self):
  data=json.loads(self.snapshot.read_text(encoding='utf8'));data['records'][0].pop('version_uri')
  bad=self.d/'missing.json';bad.write_text(json.dumps(data,ensure_ascii=False),encoding='utf8')
  p,_,_=self.run_adapter(bad)
  self.assertNotEqual(p.returncode,0)
if __name__=='__main__': unittest.main()
