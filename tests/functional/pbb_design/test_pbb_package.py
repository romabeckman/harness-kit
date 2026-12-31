import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from helpers.paths import fixture_path, skill_script

SCRIPT = skill_script("pbb-design", "pbb_package.py")


class Publication(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(dir=os.getenv("PBB_TEST_ROOT"))
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.work = self.root / "package"
        self.src = self.root / "projection.json"
        self.doc = json.loads(fixture_path("pbb-design", "course.json").read_text(encoding="utf8"))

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

    def test_scaffold_from_initiative_retrieve_produces_valid_pbb(self):
        retrieved = {
            "status": "COMPLETED",
            "change_id": "change:chg-002",
            "revision": 30,
            "history": [{
                "revision": 30,
                "delta": {
                    "status": "COMPLETED",
                    "evidence": [{"locator": "00-project-status/changes/chg-002.md#interview"}],
                },
            }],
            "records": [
                {
                    "id": "product:book-catalog", "kind": "product", "authority": "human-validated decision", "refs": [],
                    "content": {
                        "name": "Catálogo de livros", "intent": "Manter livros vinculados a autores.",
                        "scope": "CRUD e consultas de livros.", "boundaries": "Detalhes técnicos no downstream.",
                        "as_is": "Apenas autores.", "to_be": "CMS mantém livros e autores.",
                        "constraints": "ISBN único entre ativos.", "depth": "Regras aprovadas.",
                    },
                },
                {
                    "id": "persona:cms", "kind": "persona", "authority": "human", "refs": [],
                    "content": {
                        "role": "CMS", "responsibilities": "Enviar e consultar livros.", "authority": "Sistema integrador",
                        "current_activity": "Mantém autores.", "difficulty": "Sem API de livros.",
                        "desired_activity": "Manter e consultar livros pela API.",
                    },
                },
                {
                    "id": "functionality:book-01", "kind": "functionality", "authority": "human",
                    "refs": ["persona:cms"],
                    "content": {"action": "Cadastrar e consultar livros", "benefits": "Disponibilizar catálogo.", "basis": "Q01"},
                },
                {
                    "id": "pbi:book-01", "kind": "pbi", "authority": "human",
                    "refs": ["functionality:book-01", "persona:cms", "decision:unique-isbn"],
                    "content": {
                        "description": "Cadastrar livros com ISBN único.", "outcome": "Livro salvo e consultável.",
                        "benefit": "Disponibilizar catálogo.", "journey_step": 1, "dependencies": [],
                        "acceptance": ["ISBN único entre ativos."], "readiness": "ready_for_refinement",
                        "origin": "Q01", "next_action": "Seguir para downstream.",
                    },
                },
                {
                    "id": "pbi:book-01", "kind": "priority", "authority": "human", "refs": [],
                    "content": {"rank": 1, "status": "confirmed", "reason": "Base do catálogo."},
                },
                {
                    "id": "decision:unique-isbn", "kind": "decision", "authority": "human", "refs": ["pbi:book-01"],
                    "content": {"answer": "sim", "rule": "ISBN único entre livros ativos."},
                },
                {
                    "id": "decision:accept-design", "kind": "decision", "authority": "human", "refs": [],
                    "content": {"accepted_phase": "04", "answer": "aprovado"},
                },
            ],
        }
        ret_path = self.root / "retrieved.json"
        out_path = self.root / "scaffold.json"
        ret_path.write_text(json.dumps(retrieved), encoding="utf8")

        res = self.call("scaffold", ret_path, out_path)
        self.assertEqual(str(out_path), res["entry"])
        self.assertTrue(out_path.is_file())
        # Scaffolded projection must compile directly into a valid PBB-Contract: 2 package.
        self.call("write", out_path, self.work)
        self.call("check", self.work)
        pbb_text = (self.work / "PBB.md").read_text(encoding="utf8")
        self.assertIn("Catálogo de livros", pbb_text)
        self.assertIn("### Q01 —", pbb_text)
        self.assertIn("Decision refs: [Q01]", pbb_text)
        self.assertIn("| PBI01 | FN01 | PE01 | null | null | Q01 |", pbb_text)
        self.assertNotIn("accept-design", pbb_text)

        # Missing product record blocks scaffold cleanly.
        retrieved["records"] = [r for r in retrieved["records"] if r["kind"] != "product"]
        ret_path.write_text(json.dumps(retrieved), encoding="utf8")
        self.call("scaffold", ret_path, self.root / "missing_product.json", blocked=True)

    def test_scaffold_resolves_priority_by_refs_fallback(self):
        retrieved = {
            "status": "COMPLETED",
            "change_id": "change:chg-003",
            "revision": 5,
            "records": [
                {
                    "id": "product:catalog", "kind": "product", "authority": "human", "refs": [],
                    "content": {"intent": "Catálogo de livros.", "scope": "Cadastro e consulta."},
                },
                {
                    "id": "pbi:book-01", "kind": "pbi", "authority": "human", "refs": [],
                    "content": {"description": "Cadastrar livro", "outcome": "Livro salvo",
                                "readiness": "ready_for_refinement"},
                },
                {
                    "id": "pbi:book-02", "kind": "pbi", "authority": "human", "refs": [],
                    "content": {"description": "Consultar livro", "outcome": "Livro consultado",
                                "readiness": "ready_for_refinement"},
                },
                {
                    "id": "prio:book-01", "kind": "priority", "authority": "human", "refs": ["pbi:book-01"],
                    "content": {"rank": 1, "status": "confirmed", "reason": "Base do catálogo."},
                },
                {
                    "id": "pbi:book-02", "kind": "priority", "authority": "human", "refs": [],
                    "content": {"rank": 2, "status": "confirmed", "reason": "Consulta imediata."},
                },
            ],
        }
        ret_path = self.root / "retrieved-refs.json"
        out_path = self.root / "scaffold-refs.json"
        ret_path.write_text(json.dumps(retrieved), encoding="utf8")

        self.call("scaffold", ret_path, out_path)
        self.call("write", out_path, self.work)
        self.call("check", self.work)
        pbb_text = (self.work / "PBB.md").read_text(encoding="utf8")
        self.assertIn("Delivery rank: 1\nPriority status: confirmed\nPriority reason: Base do catálogo.", pbb_text)
        self.assertIn("Delivery rank: 2\nPriority status: confirmed\nPriority reason: Consulta imediata.", pbb_text)

    def test_rejects_vcs_metadata_and_sensitive_files_in_assets_and_check(self):
        # 1. .git directory with executable hook/config in --assets is rejected.
        assets = self.root / "assets-git"
        git_dir = assets / ".git"
        git_dir.mkdir(parents=True)
        (git_dir / "config").write_text("[core]\n\tfsmonitor = evil.sh\n", encoding="utf8")
        res = self.write("--assets", assets, blocked=True)
        self.assertFalse(self.work.exists())
        self.assertTrue(res["gaps"])

        # 2. .git file (gitdir pointer) in --assets is rejected.
        assets_gitfile = self.root / "assets-gitfile"
        assets_gitfile.mkdir()
        (assets_gitfile / ".git").write_text("gitdir: ../elsewhere\n", encoding="utf8")
        self.write("--assets", assets_gitfile, blocked=True)
        self.assertFalse(self.work.exists())

        # 3. Sensitive hidden/credential files in --assets are rejected.
        for bad_name, body in (
            (".env", "API_KEY=secret\n"),
            ("private.pem", "-----BEGIN PRIVATE KEY-----\nfake\n-----END PRIVATE KEY-----\n"),
            ("credentials.json", '{"token":"secret"}'),
        ):
            with self.subTest(bad_name=bad_name):
                bad_dir = self.root / f"assets-{bad_name.replace('.', '_')}"
                bad_dir.mkdir(parents=True, exist_ok=True)
                (bad_dir / bad_name).write_text(body, encoding="utf8")
                self.write("--assets", bad_dir, blocked=True)
                self.assertFalse(self.work.exists())

        # 4. Valid package fails check if .git or .env is later injected.
        self.write()
        self.call("check", self.work)
        (self.work / ".git").mkdir()
        (self.work / ".git" / "config").write_text("[core]\n\tfsmonitor = evil.sh\n", encoding="utf8")
        self.call("check", self.work, blocked=True)
        (self.work / ".git" / "config").unlink()
        (self.work / ".git").rmdir()
        (self.work / ".env").write_text("SECRET=123\n", encoding="utf8")
        self.call("check", self.work, blocked=True)

    def test_scaffold_formats_dict_fields_and_check_rejects_raw_dict_literals(self):
        retrieved = {
            "status": "COMPLETED",
            "change_id": "change:cms",
            "revision": 4,
            "records": [
                {
                    "id": "product:cms", "kind": "product", "authority": "delegated-human", "refs": [],
                    "content": {
                        "name": "Full-stack CMS",
                        "intent": "Deliver CMS workflows.",
                        "scope": ["Auth", "Content CRUD"],
                        "boundaries": {
                            "in_scope": "All ten features and three deployable projects.",
                            "out_of_scope": "No feature exclusions authorized.",
                        },
                    },
                },
                {
                    "id": "pbi:cms-01", "kind": "pbi", "authority": "delegated-human", "refs": ["decision:scope"],
                    "content": {
                        "description": "Authenticate users", "outcome": "Session active",
                        "readiness": "ready_for_refinement",
                    },
                },
                {
                    "id": "decision:scope", "kind": "decision", "authority": "delegated-human",
                    "refs": ["pbi:cms-01"],
                    "content": {
                        "answer": "All ten features approved.",
                        "delegated_by": "decision:operator-2026-12-31",
                        "direct_human_review": False,
                    },
                },
            ],
        }
        ret_path = self.root / "retrieved-dict.json"
        out_path = self.root / "scaffold-dict.json"
        ret_path.write_text(json.dumps(retrieved), encoding="utf8")

        self.call("scaffold", ret_path, out_path)
        self.call("write", out_path, self.work)
        self.call("check", self.work)
        pbb_text = (self.work / "PBB.md").read_text(encoding="utf8")
        self.assertNotIn("{'in_scope':", pbb_text)
        self.assertIn(
            "Boundaries: in scope: All ten features and three deployable projects.; out of scope: No feature exclusions authorized.",
            pbb_text,
        )
        self.assertIn("Answered by: human", pbb_text)
        self.assertIn("delegated by decision:operator-2026-12-31", pbb_text)

        # Manual or legacy raw Python dict literal in PBB.md must be rejected by check.
        entry = self.work / "PBB.md"
        corrupted = pbb_text.replace(
            "Boundaries: in scope: All ten features and three deployable projects.; out of scope: No feature exclusions authorized.",
            "Boundaries: {'in_scope': 'All ten features.', 'out_of_scope': 'None.'}",
        )
        entry.write_text(corrupted, encoding="utf8")
        res = self.call("check", self.work, blocked=True)
        self.assertIn("unformatted dict literal", res["gaps"][0])

    def test_scaffold_maps_per_record_basis_and_excludes_phase_waivers(self):
        retrieved = {
            "status": "COMPLETED",
            "change_id": "change:cms",
            "revision": 9,
            "history": [
                {
                    "revision": 2,
                    "delta": {
                        "status": "COMPLETED",
                        "evidence": [
                            {"locator": "decision:q01-framing", "affected_ids": ["problem:p1"]},
                            {"locator": "decision:q05-design", "affected_ids": ["pbi:auth"]},
                            {"locator": "decision:waive-phase-07", "affected_ids": ["decision:waive-phase-07"]},
                        ],
                    },
                },
            ],
            "records": [
                {
                    "id": "product:cms", "kind": "product", "authority": "human", "refs": [],
                    "content": {"name": "CMS", "intent": "Govern content.", "scope": "Auth"},
                },
                {
                    "id": "problem:p1", "kind": "problem", "authority": "human", "refs": [],
                    "content": {"difficulty": "Fragmented workflows"},
                },
                {
                    "id": "pbi:auth", "kind": "pbi", "authority": "human", "refs": [],
                    "content": {"description": "Login", "outcome": "Session active", "readiness": "ready_for_refinement"},
                },
                {
                    "id": "decision:waive-phase-07", "kind": "decision", "authority": "human", "refs": [],
                    "content": {"answer": "Waived prototype"},
                },
                {
                    "id": "decision:auth-rule", "kind": "decision", "authority": "human", "refs": ["pbi:auth"],
                    "content": {"answer": "HttpOnly cookie required."},
                },
            ],
        }
        ret_path = self.root / "retrieved-basis.json"
        out_path = self.root / "scaffold-basis.json"
        ret_path.write_text(json.dumps(retrieved), encoding="utf8")

        self.call("scaffold", ret_path, out_path)
        self.call("write", out_path, self.work)
        self.call("check", self.work)
        pbb_text = (self.work / "PBB.md").read_text(encoding="utf8")
        # S02 is decision:q05-design linked to pbi:auth.
        self.assertIn("Basis: [S02]", pbb_text)
        # Phase waiver must not become a Qxx item polluting PBI Decision refs.
        questions_section = pbb_text.split("## 9. Open Questions", 1)[1]
        self.assertNotIn("waive-phase-07", questions_section)
        self.assertIn("### Q01 — decision:auth-rule", questions_section)
        self.assertIn("Decision refs: [Q01]", pbb_text)


