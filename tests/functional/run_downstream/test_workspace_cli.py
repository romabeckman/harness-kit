import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from helpers.paths import skill_script

SCRIPT = skill_script("run-downstream", "workspace.py")


class WorkspaceCliTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name).resolve()
        self.app = self.root / "app"
        self.memory = self.root / "memory"

    def run_cli(self, *args):
        return subprocess.run([sys.executable, "-B", str(SCRIPT), *map(str, args)],
                              cwd=self.root, capture_output=True, text=True, encoding="utf-8")

    def _create_business_memory_markers(self, root=None):
        target = root or self.memory
        (target / "00-project-status").mkdir(parents=True, exist_ok=True)
        (target / ".digest.md").write_text("# Digest\n", encoding="utf-8")
        (target / "00-project-status" / "overview.md").write_text("# Overview\n", encoding="utf-8")

    def test_technical_digest_keeps_software_workspace_eligible(self):
        docs = self.app / "docs"
        docs.mkdir(parents=True)
        (docs / ".digest.md").touch()
        result = self.run_cli("--state-root", "app", "--project-path", "app")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(json.loads(result.stdout), {
            "stateRoot": str(self.app), "projectPaths": [str(self.app)],
        })
        self.assertFalse((docs / "product").exists())

    def test_explicit_business_root_is_protected_without_markers(self):
        result = self.run_cli("--state-root", self.app, "--project-path", self.memory / "src",
                              "--business-root", self.memory)
        self.assertEqual(result.returncode, 1)
        self.assertIn(str(self.memory), result.stderr)
        self.assertIn("authorize a separate software directory", result.stderr)

    def test_blank_destination_cannot_fall_back_to_current_directory(self):
        for state, project in (("", self.app), (self.app, ""), (self.app, " ")):
            with self.subTest(state=state, project=project):
                result = self.run_cli("--state-root", state, "--project-path", project)
                self.assertEqual(result.returncode, 2, result.stdout or result.stderr)
                self.assertIn("expected a nonempty path", result.stderr)

    def test_workspace_parent_rejected_as_project_path_with_explicit_business_root(self):
        result = self.run_cli(
            "--state-root", self.root,
            "--project-path", self.root,
            "--business-root", self.memory,
        )
        self.assertEqual(result.returncode, 1, result.stdout)
        self.assertIn("workspace parent containing business-memory", result.stderr)
        self.assertIn("sibling software directory", result.stderr)
        self.assertIn("--allow-workspace-root-as-project", result.stderr)

    def test_workspace_parent_rejected_as_project_path_via_direct_child_markers(self):
        self._create_business_memory_markers()
        result = self.run_cli("--state-root", self.root, "--project-path", self.root)
        self.assertEqual(result.returncode, 1, result.stdout)
        self.assertIn("workspace parent containing business-memory", result.stderr)

    def test_workspace_parent_allowed_as_state_root_with_sibling_project(self):
        self._create_business_memory_markers()
        for extra in ((), ("--business-root", self.memory)):
            with self.subTest(extra=extra):
                result = self.run_cli("--state-root", self.root, "--project-path", self.app, *extra)
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertEqual(json.loads(result.stdout), {
                    "stateRoot": str(self.root),
                    "projectPaths": [str(self.app)],
                })

    def test_workspace_parent_allowed_as_project_path_only_with_explicit_flag(self):
        self._create_business_memory_markers()
        result = self.run_cli(
            "--state-root", self.root,
            "--project-path", self.root,
            "--business-root", self.memory,
            "--allow-workspace-root-as-project",
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(json.loads(result.stdout), {
            "stateRoot": str(self.root),
            "projectPaths": [str(self.root)],
        })

    def test_allow_workspace_root_flag_never_overrides_business_memory_protection(self):
        self._create_business_memory_markers()
        result = self.run_cli(
            "--state-root", self.root,
            "--project-path", self.memory,
            "--business-root", self.memory,
            "--allow-workspace-root-as-project",
        )
        self.assertEqual(result.returncode, 1, result.stdout)
        self.assertIn("inside business-memory", result.stderr)

    def test_deeply_nested_business_memory_cannot_be_overridden_by_workspace_root_flag(self):
        nested = self.root / "nested" / "memory"
        self._create_business_memory_markers(nested)
        result = self.run_cli(
            "--state-root", self.root,
            "--project-path", self.root,
            "--business-root", nested,
            "--allow-workspace-root-as-project",
        )
        self.assertEqual(result.returncode, 1, result.stdout)
        self.assertIn("direct child", result.stderr)

    def test_write_target_validation_blocks_business_memory_and_outside_escape(self):
        (self.app / "src").mkdir(parents=True)
        (self.memory / "04-architecture").mkdir(parents=True)
        ok_target = self.app / "src" / "main.py"
        result = self.run_cli(
            "--state-root", self.app,
            "--project-path", self.app,
            "--business-root", self.memory,
            "--target-path", ok_target,
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(json.loads(result.stdout)["targetPaths"], [str(ok_target)])

        # Target directly inside business memory is rejected.
        bad_mem = self.run_cli(
            "--state-root", self.app,
            "--project-path", self.app,
            "--business-root", self.memory,
            "--target-path", self.memory / "04-architecture" / "doc.md",
        )
        self.assertEqual(bad_mem.returncode, 1, bad_mem.stdout)
        self.assertIn("inside business-memory", bad_mem.stderr)

        # Target outside all authorized roots is rejected.
        outside = self.run_cli(
            "--state-root", self.app,
            "--project-path", self.app,
            "--business-root", self.memory,
            "--target-path", self.root / "unrelated" / "file.txt",
        )
        self.assertEqual(outside.returncode, 1, outside.stdout)
        self.assertIn("outside authorized", outside.stderr)


if __name__ == "__main__":
    unittest.main()
