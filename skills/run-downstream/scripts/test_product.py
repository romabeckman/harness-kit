import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

SCRIPT = Path(__file__).with_name("product.py")
CONFIG_SCRIPT = SCRIPT.with_name("bootstrap_config.py")
WORKSPACE_SCRIPT = SCRIPT.with_name("workspace.py")


class ProductTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.product = self.root / "docs" / "product"
        self.run_cli("init")

    def tearDown(self):
        self.temp.cleanup()

    def run_cli(self, *args, success=True, script=SCRIPT):
        result = subprocess.run([sys.executable, "-B", str(script), "--project", str(self.root), *args], capture_output=True, text=True, encoding="utf-8")
        self.assertEqual(result.returncode == 0, success, result.stderr or result.stdout)
        return result

    def seed(self):
        with (self.product / "BACKLOG.md").open("a", encoding="utf-8") as f:
            f.write("| **F001** | Title | `domain` | backend | HIGH | None | 0 | - | - | `NOT_STARTED` |\n")
        with (self.product / "DEVELOPMENT-STATE.md").open("a", encoding="utf-8") as f:
            f.write("| F001 | 01 | app | Implement | domain | - | NOT_STARTED |\n")

    def test_init_preserves_and_status_reports(self):
        self.seed()
        before = (self.product / "BACKLOG.md").read_bytes()
        self.run_cli("init")
        self.assertEqual(before, (self.product / "BACKLOG.md").read_bytes())
        status = json.loads(self.run_cli("status").stdout)
        self.assertEqual(status["features"][0]["ID"], "F001")
        self.assertEqual(status["taskCount"], 1)

    def test_updates_and_escaped_decision(self):
        self.seed()
        self.run_cli("feature", "F001", "--status", "IN_PROGRESS", "--reworks", "1")
        self.run_cli("task", "F001", "app", "01", "--phase", "IMPLEMENTATION", "--status", "IN_PROGRESS")
        self.run_cli("decision", "--feature", "F001", "--decision", "Started | planning", "--rationale", "Evidence")
        self.run_cli("decision", "--feature", "F001", "--decision", "Started | planning", "--rationale", "Evidence", "--once")
        result = json.loads(self.run_cli("status").stdout)
        self.assertEqual(result["features"][0]["Status"], "IN_PROGRESS")
        self.assertEqual(result["tasks"][0]["Status"], "IN_PROGRESS")
        self.assertEqual(len(result["decisions"]), 1)
        self.assertIn(r"Started \| planning", (self.product / "DECISIONS.md").read_text(encoding="utf-8"))

    def test_rejects_ambiguous_or_broken_data_without_writing(self):
        self.seed()
        path = self.product / "BACKLOG.md"
        with path.open("a", encoding="utf-8") as f:
            f.write("| F001 | duplicate | domain | backend | HIGH | None | 0 | - | - | NOT_STARTED |\n")
        before = path.read_bytes()
        self.run_cli("feature", "F001", "--status", "COMPLETED", success=False)
        self.assertEqual(path.read_bytes(), before)
        self.run_cli("status", success=False)

    def test_refuses_malformed_table(self):
        path = self.product / "DECISIONS.md"
        path.write_text("corrupt", encoding="utf-8")
        self.run_cli("decision", "--feature", "F001", "--decision", "x", "--rationale", "y", success=False)
        self.assertEqual(path.read_text(encoding="utf-8"), "corrupt")

    def test_import_and_batch_update_are_safe_to_retry(self):
        features = self.root / "features.json"
        features.write_text(json.dumps([{
            "ID": "F001", "Title": "Feature", "Domain": "domain", "Agent": "backend",
            "Priority": "HIGH",
        }]), encoding="utf-8")
        self.run_cli("import-features", "--file", str(features))
        tasks = self.root / "tasks.json"
        tasks.write_text(json.dumps([
            {"Feature ID": "F001", "Task ID": "01", "Project": project,
             "Description": "Develop | test", "Domain": "domain"}
            for project in ("first", "second")
        ]), encoding="utf-8")
        self.run_cli("import-tasks", "--file", str(tasks))
        path = self.product / "DEVELOPMENT-STATE.md"
        before = path.read_bytes()
        self.run_cli("tasks", "F001", "--key", "first", "01", "--key", "missing", "01",
                     "--status", "COMPLETED", success=False)
        self.assertEqual(path.read_bytes(), before)
        self.run_cli("tasks", "F001", "--all", "--status", "COMPLETED", "--phase=-")
        after = path.read_bytes()
        self.run_cli("import-tasks", "--file", str(tasks))
        self.assertEqual(path.read_bytes(), after)
        status = json.loads(self.run_cli("status").stdout)
        self.assertEqual([row["Status"] for row in status["tasks"]], ["COMPLETED", "COMPLETED"])

    def test_config_preserves_unrelated_fields_and_rejects_invalid_updates(self):
        self.seed()
        self.assertFalse((self.product / "BOOTSTRAP-CONFIG.json").exists())
        self.run_cli("init", script=CONFIG_SCRIPT)
        path = self.product / "BOOTSTRAP-CONFIG.json"
        initial = json.loads(path.read_text(encoding="utf-8"))
        initial["custom"] = {"keep": True}
        initial["cycleCounter"]["lastAutoTuningAt"] = "prior"
        path.write_text(json.dumps(initial), encoding="utf-8")
        before = path.read_bytes()
        self.run_cli("init", script=CONFIG_SCRIPT)
        self.run_cli("set", "--score-tl", "NaN", success=False, script=CONFIG_SCRIPT)
        self.run_cli("set", "--phase", "PHASE_A", "--active", "F999", success=False, script=CONFIG_SCRIPT)
        self.assertEqual(path.read_bytes(), before)
        steering = self.root / "rules.json"
        steering.write_text('{"review": ["Use evidence"]}', encoding="utf-8")
        self.run_cli("set", "--phase", "PHASE_A", "--active", "F001", "--project-path", "first",
                     "--project-path", "second", "--score-tl", "0.8", "--max-reworks", "3",
                     "--user-provided", "true", "--steering-file", str(steering), script=CONFIG_SCRIPT)
        self.run_cli("set", "--phase", "PHASE_E", "--clear-active", "--completed-cycles", "1",
                     script=CONFIG_SCRIPT)
        saved = json.loads(self.run_cli("show", script=CONFIG_SCRIPT).stdout)
        self.assertEqual(saved["currentPhase"], "PHASE_E")
        self.assertIsNone(saved["activeFeatureId"])
        self.assertEqual(saved["cycleCounter"], {"completedCycles": 1, "lastAutoTuningAt": "prior"})
        self.assertEqual(saved["scoreThresholdTL"], 0.8)
        self.assertEqual(saved["completionCriteria"], {"maxReworks": 3, "userProvided": True})
        self.assertEqual(saved["projectPaths"], ["first", "second"])
        self.assertEqual(saved["steeringRules"]["review"], ["Use evidence"])
        self.assertEqual(saved["steeringRules"]["planning"], [])
        self.assertEqual(saved["custom"], {"keep": True})

    def test_blocks_memory_destinations_and_allows_sibling_software(self):
        memory = self.root / "memory"
        status = memory / "00-project-status"
        status.mkdir(parents=True)
        (memory / ".digest.md").touch()
        (status / "overview.md").touch()
        app = self.root / "app"

        def run(script, *args):
            return subprocess.run([sys.executable, "-B", str(script), *map(str, args)],
                                  capture_output=True, text=True, encoding="utf-8")

        result = run(WORKSPACE_SCRIPT, "--state-root", app, "--project-path", app)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(json.loads(result.stdout)["projectPaths"], [str(app.resolve())])
        for state, projects in ((memory, [app]), (app, [app, memory / "src"])):
            with self.subTest(state=state, projects=projects):
                project_args = [arg for project in projects for arg in ("--project-path", project)]
                result = run(WORKSPACE_SCRIPT, "--state-root", state, *project_args)
                self.assertEqual(result.returncode, 1)
                self.assertIn("authorize a separate software directory", result.stderr)

        for script in (SCRIPT, CONFIG_SCRIPT):
            result = run(script, "--project", memory / "src", "init")
            self.assertEqual(result.returncode, 1)
        self.assertFalse((memory / "src").exists())
        self.assertFalse(app.exists())

        self.run_cli("init", script=CONFIG_SCRIPT)
        config_path = self.product / "BOOTSTRAP-CONFIG.json"
        before = config_path.read_bytes()
        self.run_cli("set", "--project-path", "memory/src", success=False, script=CONFIG_SCRIPT)
        self.assertEqual(config_path.read_bytes(), before)


if __name__ == "__main__":
    unittest.main()
