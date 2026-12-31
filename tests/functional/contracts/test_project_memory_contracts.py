import tempfile
import unittest
from pathlib import Path

from helpers.paths import REPO_ROOT, load_skill_module, skill_dir
from helpers.project_memory import write_doc

build_docs_graph = load_skill_module("project-memory", "generate_docs_graph").build_docs_graph


class ProjectMemoryContractTests(unittest.TestCase):
    def test_development_consumers_define_micrograph_fast_paths(self) -> None:
        repository = REPO_ROOT
        tdd_skill = (repository / "skills" / "tdd-orchestrator" / "SKILL.md").read_text(
            encoding="utf-8"
        )
        scope_skill = (repository / "skills" / "scope-refinement" / "SKILL.md").read_text(
            encoding="utf-8"
        )

        for field in ("entrypoints", "registration_files", "reference_files", "code_files", "test_files"):
            self.assertIn(field, tdd_skill)
        self.assertIn("stale", tdd_skill.lower())
        self.assertIn("${orientation}", scope_skill)
        self.assertIn("once", scope_skill.lower())

        for agent_file in sorted((repository / "skills" / "scope-refinement" / "agents").glob("*.md")):
            agent = agent_file.read_text(encoding="utf-8")
            self.assertIn("${orientation}", agent, agent_file.name)
            self.assertIn("fallback", agent.lower(), agent_file.name)

    def test_feature_template_exposes_direct_source_routing_fields(self) -> None:
        template = (skill_dir("project-memory") / "references" / "DOCUMENT-TEMPLATE.md").read_text(
            encoding="utf-8"
        )

        for field in ("entrypoints", "registration_files", "reference_files", "code_files", "test_files"):
            self.assertIn(f'"{field}"', template)

    def test_readme_rules_preserve_direct_path_fast_route(self) -> None:
        rules = (skill_dir("project-memory") / "references" / "README-RULES.md").read_text(
            encoding="utf-8"
        )

        self.assertIn("exact path", rules.lower())

    def test_document_budgets_cover_markdown_digest_and_graph(self) -> None:
        skill_directory = skill_dir("project-memory")
        skill = (skill_directory / "SKILL.md").read_text(encoding="utf-8")
        self.assertIn("Generated or updated Markdown has a **20,000-character maximum for the whole file**", skill)
        self.assertIn("including YAML frontmatter, fenced blocks, and all whitespace", skill)
        self.assertIn("split it into two or more feature documents", skill)
        self.assertIn("5,000 characters and fewer than 60 lines", skill)
        self.assertIn("`docs/.graph.json` has no file size limit", skill)

        references = skill_directory / "references"
        for name in ("ARCHITECTURE-RULES.md", "DOCUMENT-TEMPLATE.md", "DOCUMENT-CONTRACT.md",
                     "README-RULES.md", "TESTS-RULES.md", "ONTOLOGY-RULES.md"):
            rules = (references / name).read_text(encoding="utf-8")
            with self.subTest(reference=name):
                self.assertIn("TOTAL CONTEXT BUDGET", rules)
                self.assertNotIn("10,000", rules)

        readme_rules = (references / "README-RULES.md").read_text(encoding="utf-8")
        self.assertIn("20,000 characters for the whole file", readme_rules)

    def test_architecture_rules_defines_size_limit_and_decomposition(self) -> None:
        rules = (skill_dir("project-memory") / "references" / "ARCHITECTURE-RULES.md").read_text(
            encoding="utf-8"
        )

        self.assertIn("20,000", rules)
        self.assertIn("docs/adr/", rules)

    def test_skill_defines_macro_routing_rules_and_step_9_schema(self) -> None:
        skill_content = (skill_dir("project-memory") / "SKILL.md").read_text(encoding="utf-8")
        self.assertIn("read: must | optional", skill_content)
        self.assertIn("related_docs.must_read", skill_content)
        self.assertIn("related_docs.optional", skill_content)
        self.assertIn("exceeds 300 characters", skill_content)
        self.assertIn("both must and optional", skill_content)

    def test_template_defines_macro_routing_fields(self) -> None:
        template = (skill_dir("project-memory") / "references" / "DOCUMENT-TEMPLATE.md").read_text(encoding="utf-8")
        self.assertIn("read: [must | optional]", template)
        self.assertIn("when: \"[required only for optional, max 300 chars]\"", template)

    def test_database_and_api_design_adrs_with_business_refs_and_routing(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            docs = Path(temp_dir) / "docs"
            write_doc(docs / "adr" / "ARCHITECTURE.md", "adr:architecture")
            write_doc(
                docs / "adr" / "DATABASE.md",
                "adr:database",
                (
                    'business_refs: ["domain-model:order"]\n'
                    "edges:\n"
                    "  - relation: references\n"
                    '    target: "adr:architecture"'
                ),
                doc_type="adr",
            )
            write_doc(
                docs / "adr" / "API-DESIGN.md",
                "adr:api-design",
                (
                    'business_refs: ["contract:checkout-orders-api"]\n'
                    "edges:\n"
                    "  - relation: references\n"
                    '    target: "adr:architecture"'
                ),
                doc_type="adr",
            )
            feature_edges = (
                "edges:\n"
                "  - relation: implements\n"
                '    target: "adr:database"\n'
                "    read: must\n"
                "  - relation: references\n"
                '    target: "adr:api-design"\n'
                "    read: optional\n"
                '    when: "Read when modifying checkout API endpoints"'
            )
            write_doc(docs / "feature" / "checkout.md", "feature:checkout", edges=feature_edges, doc_type="feature")

            graph = build_docs_graph(docs)
            nodes_by_id = {n["id"]: n for n in graph["nodes"]}
            self.assertEqual(["domain-model:order"], nodes_by_id["adr:database"]["business_refs"])
            self.assertEqual(["contract:checkout-orders-api"], nodes_by_id["adr:api-design"]["business_refs"])
            self.assertEqual(["adr:database"], nodes_by_id["feature:checkout"]["related_docs"]["must_read"])
            self.assertEqual(
                [{"target": "adr:api-design", "description": "Read when modifying checkout API endpoints"}],
                nodes_by_id["feature:checkout"]["related_docs"]["optional"],
            )

        refs_dir = skill_dir("project-memory") / "references"
        self.assertTrue((refs_dir / "DATA-API-RULES.md").is_file())
        self.assertIn("DATA-API-RULES.md", (refs_dir / "DOCUMENT-CONTRACT.md").read_text(encoding="utf-8"))
        self.assertIn("DATA-API-RULES.md", (refs_dir / "ARCHITECTURE-RULES.md").read_text(encoding="utf-8"))

    def test_tdd_step5_and_project_dreaming_align_on_missing_historical_ids(self) -> None:
        contracts = (skill_dir("project-dreaming") / "references" / "CONTRACTS.md").read_text(encoding="utf-8")
        dreaming = (skill_dir("project-dreaming") / "SKILL.md").read_text(encoding="utf-8")
        tdd_mem = (skill_dir("tdd-orchestrator") / "references" / "MEMORY.md").read_text(encoding="utf-8")
        self.assertIn("do **not** require `incomplete`", contracts)
        self.assertIn("never force `incomplete`", dreaming)
        self.assertIn("Absent historical IDs do not block `project-dreaming`", tdd_mem)


if __name__ == "__main__":
    unittest.main()
