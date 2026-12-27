from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from helpers.paths import load_skill_module

validate_workspace = load_skill_module("run-downstream", "workspace").validate_workspace


class WorkspaceUnitTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name).resolve()
        self.app = self.root / "app"
        self.memory = self.root / "memory"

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

    def test_subdirectory_alias_into_business_memory_is_rejected(self):
        (self.app / "src").mkdir(parents=True)
        (self.app / "packages" / "web" / "src").mkdir(parents=True)
        (self.memory / "04-architecture").mkdir(parents=True)
        resolve = Path.resolve

        for redirected_dir in (self.app / "src", self.app / "packages" / "web" / "src"):
            with self.subTest(redirected=redirected_dir):
                def resolve_with_sub_alias(path, target=redirected_dir):
                    if path == target:
                        return self.memory / "04-architecture"
                    return resolve(path)

                with patch.object(Path, "resolve", resolve_with_sub_alias):
                    with self.assertRaisesRegex(ValueError, "inside business-memory"):
                        validate_workspace(self.app, [self.app], self.memory)

    def test_state_docs_specs_and_adr_aliases_into_business_memory_are_rejected(self):
        resolve = Path.resolve
        for sub in ("specs", "adr"):
            redirected = self.app / "docs" / sub
            with self.subTest(sub=sub):
                def resolve_with_docs_alias(path, target=redirected):
                    if path == target:
                        return self.memory / "04-architecture"
                    return resolve(path)

                with patch.object(Path, "resolve", resolve_with_docs_alias):
                    with self.assertRaisesRegex(ValueError, "inside business-memory"):
                        validate_workspace(self.app, [self.app], self.memory)

    def test_build_and_output_subdirectory_aliases_are_rejected_at_preflight(self):
        (self.app / "build" / "generated").mkdir(parents=True)
        (self.app / "dist" / "out").mkdir(parents=True)
        (self.memory / "04-architecture").mkdir(parents=True)
        resolve = Path.resolve

        for redirected_dir in (self.app / "build" / "generated", self.app / "dist" / "out"):
            with self.subTest(redirected=redirected_dir):
                def resolve_with_output_alias(path, target=redirected_dir):
                    if path == target:
                        return self.memory / "04-architecture"
                    return resolve(path)

                with patch.object(Path, "resolve", resolve_with_output_alias):
                    with self.assertRaisesRegex(ValueError, "inside business-memory"):
                        validate_workspace(self.app, [self.app], self.memory)

    def test_target_path_blocks_redirected_build_or_dependency_descendant_without_full_scan(self):
        (self.app / "build" / "generated").mkdir(parents=True)
        (self.app / "node_modules" / "pkg" / "out").mkdir(parents=True)
        (self.memory / "04-architecture").mkdir(parents=True)
        resolve = Path.resolve

        for redirected_dir, target_file in (
            (self.app / "build" / "generated", self.app / "build" / "generated" / "schema.py"),
            (self.app / "node_modules" / "pkg" / "out", self.app / "node_modules" / "pkg" / "out" / "index.js"),
        ):
            with self.subTest(target=target_file):
                def resolve_with_alias(path, bad=redirected_dir):
                    if path == bad:
                        return self.memory / "04-architecture"
                    return resolve(path)

                with patch.object(Path, "resolve", resolve_with_alias):
                    with patch("workspace.scan_subdirectories_for_aliases") as scan_mock:
                        with self.assertRaisesRegex(ValueError, "inside business-memory"):
                            validate_workspace(
                                self.app, [self.app], self.memory, target_paths=[target_file]
                            )
                        scan_mock.assert_not_called()


if __name__ == "__main__":
    unittest.main()
