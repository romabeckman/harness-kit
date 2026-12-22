import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

HERE = Path(__file__).resolve().parent
SCRIPT = HERE.parent / "scripts/pbb_package.py"


class Publication(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(dir=os.getenv("PBB_TEST_ROOT"))
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.work = self.root / "package"
        self.src = self.root / "projection.json"
        self.doc = json.loads((HERE / "course.json").read_text(encoding="utf8"))

    def call(self, *args, blocked=False):
        result = subprocess.run([sys.executable, str(SCRIPT), *args], capture_output=True)
        self.assertEqual(result.returncode, 1 if blocked else 0, result.stderr or result.stdout)
        data = json.loads(result.stdout)
        self.assertEqual(data["status"], "BLOCKED" if blocked else "COMPLETED")
        return data

    def write(self, *args, blocked=False):
        self.src.write_text(json.dumps(self.doc), encoding="utf8")
        return self.call("write", self.src, self.work, *args, blocked=blocked)

    def test_persona_must_belong_to_functionality(self):
        rows = {r["id"]: r for r in self.doc["records"]}
        self.doc["records"].append(dict(rows["PE01"], id="PE02", title="Instructor"))
        rows["PBI01"]["fields"]["Persona"] = "PE02"
        self.assertIn("PBI01: PE02", self.write(blocked=True)["gaps"][0])
        rows["FN01"]["fields"]["Personas"].append("PE02")
        self.write()

    def test_benefit_reference_must_match_parent(self):
        rows = {r["id"]: r for r in self.doc["records"]}
        self.doc["records"].append(dict(rows["FN01"], id="FN02"))
        fields = rows["PBI01"]["fields"]
        for target in ("FN99", "FN02"):
            with self.subTest(target=target):
                fields["Benefit"] = target
                self.assertIn("PBI01: Benefit", self.write(blocked=True)["gaps"][0])
        fields["Benefit"] = "Compare levels without opening each course."
        self.write()

    def test_validated_entry_exposes_readiness_for_handoff(self):
        from runpy import run_path
        self.write()
        records = run_path(str(SCRIPT))['check_entry']((self.work / 'PBB.md').read_text(encoding='utf8'), False)
        self.assertEqual(records['PBI01']['Refinement state'], 'ready_for_refinement')

    def test_provenance_checked_before_asset_staging(self):
        question = next(row for row in self.doc['records'] if row['id'] == 'Q01')
        question['fields']['Answered by'] = 'model'
        error = self.write('--assets', self.root / 'missing', blocked=True)
        self.assertIn('Q01: decision provenance', error['gaps'][0])
        self.assertFalse(self.work.exists())

    def test_retired_mapping_cannot_reactivate_pbi(self):
        rows = self.doc.pop("records")
        retired = json.loads(json.dumps(rows[4]))
        retired["id"] = "PBI02"
        retired["fields"]["Decision refs"] = []
        self.doc = {"status":"COMPLETED", "change_id":"change:course",
                    "records":[{"content":{"pbb":v}} for v in [*rows, self.doc]] +
                              [{"id":"PBI02","kind":"pbi","content":{"retired":True,"pbb":retired}}]}
        self.write()
        text = (self.work / "PBB.md").read_text(encoding="utf8")
        self.assertNotIn("PBI02", text)
        self.assertIn("PBI01", text)

    def test_variant_requires_entry_and_specification(self):
        ui = self.root / "assets/ui-prototype/course"
        ui.mkdir(parents=True)
        (ui / "index.html").write_text("<h1>Catalogue</h1>")
        self.doc["companions"] = {"ui-prototype/course/README.md":{"description":"Catalogue"}}
        for body in ("![Image](index.html)\n## Structural Specification\nCatalogue",
                     "## Structural Specification\nCatalogue", "[View](index.html)",
                     "[View](index.html)\n## Structural Specification\n\n## Other\nNotes"):
            with self.subTest(body=body):
                (ui / "README.md").write_text("[Back](../../PBB.md)\n" + body)
                self.write("--assets", ui.parents[1], blocked=True)
                self.assertFalse(self.work.exists())

    def test_semantic_retrieval_and_linked_assets(self):
        ui = self.root / "assets/ui-prototype/course"
        ui.mkdir(parents=True)
        (ui / "README.md").write_text("[View](index.html) [Back](../../PBB.md)\n## Structural Specification\nCatalogue")
        (ui / "index.html").write_text("<h1>Catalogue</h1>")
        self.doc["companions"] = {
            "rules.md": {"description": "Display rules", "content": "# Rules\n[Return](PBB.md)"},
            "ui-prototype/course/README.md": {"description": "Reviewed catalogue"}
        }
        rows = self.doc.pop("records")
        self.doc = {"status":"COMPLETED", "change_id":"change:course",
                    "records":[{"content":{"pbb":v}} for v in [*rows, self.doc]]}
        self.write("--assets", ui.parents[1])
        self.call("check", self.work)
        original = (self.work / "PBB.md").read_bytes()
        self.assertIn(b"| PBI01 | FN01 | PE01 | PR01 | EX01 | Q01 |", original)
        self.assertEqual(original.count(b"](ui-prototype/course/README.md)"), 1)
        self.write(blocked=True)
        self.assertEqual(original, (self.work / "PBB.md").read_bytes())
        (self.work / "ui-prototype/course/index.html").unlink()
        self.call("check", self.work, blocked=True)

    def test_sdk_and_traceability(self):
        self.doc["records"][-1]["fields"]["Human statement"] = "  Literal\nanswer"
        self.write("--sdk")
        self.call("check", self.work, "--sdk")
        entry = self.work / "PBB.md"
        data = entry.read_text(encoding="utf8")
        self.assertIn('json:"  Literal\\nanswer"', data)
        entry.write_text(data.replace("| FN01 |","| FN02 |"), encoding="utf8")
        self.call("check", self.work, blocked=True)

    def test_reject_invalid_without_partial_output(self):
        pbi = self.doc["records"][4]["fields"]
        for key, value in [("Functionality","FN99"), ("Persona","PR01"),
                           ("Decision refs",[]), ("Delivery rank",0), ("Priority status","later")]:
            old = pbi[key]
            pbi[key] = value
            self.write(blocked=True)
            self.assertFalse(self.work.exists())
            pbi[key] = old
        self.doc["companions"] = {"../escape.md":{"description":"desc","content":"bad"}}
        self.write(blocked=True)
        self.assertFalse((self.root / "escape.md").exists())

    def test_partial(self):
        self.doc["records"] = self.doc["records"][:2]
        self.write()
        self.call("check", self.work)
        self.assertIn("No open questions.", (self.work / "PBB.md").read_text(encoding="utf8"))

    def test_index_backlink_and_anchor(self):
        self.doc["companions"] = {"rules.md":{"description":"Limits", "content":"# Rules\n[Back](PBB.md#1-product)"}}
        self.write()
        text = (self.work / "PBB.md").read_text(encoding="utf8")
        self.assertIn("**Index**", text)
        file = self.work / "rules.md"
        for content in ("# Rules", "[Back](PBB.md#missing)"):
            file.write_text(content)
            self.call("check", self.work, blocked=True)

    def test_duplicate_projection_fields_rejected(self):
        self.src.write_text('{"title":"lost",' + json.dumps(self.doc)[1:])
        self.call("write", self.src, self.work, blocked=True)
