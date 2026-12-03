import csv, json, subprocess, sys, tempfile, unittest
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
 def test_snapshot_converts_all_eight_as_metadata_only(self):
  p,out,raw=self.run_adapter()
  self.assertEqual(p.returncode,0,p.stderr)
  with out.open(encoding='utf-8-sig',newline='') as f: rows=list(csv.DictReader(f))
  self.assertEqual(len(rows),8)
  self.assertTrue(all(r['source_id']=='SRC001' and r['verification_status']=='Unverified' and r['access_status']=='metadata_only' and not r['license'] for r in rows))
  self.assertTrue(all(r['source_record_id']==r['openiti_uri'] for r in rows))
  self.assertEqual(len(raw.read_text(encoding='utf8').splitlines()),8)
 def test_school_families_are_conservative(self):
  p,out,_=self.run_adapter(); self.assertEqual(p.returncode,0,p.stderr)
  with out.open(encoding='utf-8-sig',newline='') as f: rows=list(csv.DictReader(f))
  by_title={r['title_ar']:r['school_family'] for r in rows}
  self.assertEqual(by_title['الكافي'],"Shi'i")
  self.assertEqual(by_title['المبسوط'],"Sunni")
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
