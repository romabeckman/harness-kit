import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from helpers.paths import skill_script
from helpers.project_memory import write_doc


class BuildDocsGraphCliTests(unittest.TestCase):
    def test_cli_status_output_is_cp1252_safe(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            docs = Path(temp_dir) / "docs"
            write_doc(docs / "adr" / "architecture.md", "adr:architecture")
            environment = os.environ.copy()
            environment["PYTHONIOENCODING"] = "cp1252"

            result = subprocess.run(
                [sys.executable, str(skill_script("project-memory", "generate_docs_graph.py")), str(docs)],
                capture_output=True,
                text=True,
                env=environment,
            )

            self.assertEqual(0, result.returncode, result.stderr)
            graph = json.loads((docs / ".graph.json").read_text(encoding="utf-8"))
            self.assertEqual([], graph["related_projects"])

    def test_cli_preserves_related_projects_when_regenerating_document_graph(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            docs = Path(temp_dir) / "docs"
            write_doc(docs / "adr" / "architecture.md", "adr:architecture")
            (docs / ".graph.json").write_text(
                json.dumps({
                    "nodes": [],
                    "edges": [],
                    "related_projects": [
                        {"key": "ledger", "relation": "provides_to"},
                        {"key": "authentication", "relation": "depends_on"},
                    ],
                }),
                encoding="utf-8",
            )

            result = subprocess.run(
                [sys.executable, str(skill_script("project-memory", "generate_docs_graph.py")), str(docs)],
                capture_output=True,
                text=True,
            )

            self.assertEqual(0, result.returncode, result.stderr)
            graph = json.loads((docs / ".graph.json").read_text(encoding="utf-8"))
            self.assertEqual(["adr:architecture"], [node["id"] for node in graph["nodes"]])
            self.assertEqual(
                [
                    {"key": "authentication", "relation": "depends_on"},
                    {"key": "ledger", "relation": "provides_to"},
                ],
                graph["related_projects"],
            )


if __name__ == "__main__":
    unittest.main()
