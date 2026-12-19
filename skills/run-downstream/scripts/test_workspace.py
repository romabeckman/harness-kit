import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

from workspace import validate_workspace


SCRIPT = Path(__file__).resolve().with_name("workspace.py")


class WorkspaceTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name).resolve()
        self.app = self.root / "app"
        self.memory = self.root / "memory"

    def run_cli(self, *args):
        return subprocess.run([sys.executable, "-B", str(SCRIPT), *map(str, args)],
                              cwd=self.root, capture_output=True, text=True, encoding="utf-8")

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

    def test_resolved_destination_and_product_state_cannot_enter_business_memory(self):
        project_alias = self.root / "alias"
        product_state = self.app / "docs" / "product"
        resolve = Path.resolve

        for redirected_path in (project_alias, product_state):
            with self.subTest(path=redirected_path):
                def resolve_with_alias(path):
                    if path == redirected_path:
                        return self.memory / "redirected"
                    return resolve(path)

                with patch.object(Path, "resolve", resolve_with_alias):
                    with self.assertRaisesRegex(ValueError, "inside business-memory"):
                        validate_workspace(self.app, [project_alias], self.memory)

    def test_blank_destination_cannot_fall_back_to_current_directory(self):
        for state, project in (("", self.app), (self.app, ""), (self.app, " ")):
            with self.subTest(state=state, project=project):
                result = self.run_cli("--state-root", state, "--project-path", project)
                self.assertEqual(result.returncode, 2, result.stdout or result.stderr)
                self.assertIn("expected a nonempty path", result.stderr)


if __name__ == "__main__":
    unittest.main()
