import tempfile
import unittest
from pathlib import Path

from helpers.paths import load_skill_module
from helpers.project_memory import append_micrograph, write_doc

build_docs_graph = load_skill_module("project-memory", "generate_docs_graph").build_docs_graph


class BuildDocsGraphTests(unittest.TestCase):
    def test_external_business_refs(self):
        with tempfile.TemporaryDirectory() as tmp:
            docs = Path(tmp) / 'docs'
            path = docs / 'feature' / 'refund.md'
            write_doc(path, 'feature:refund', 'business_refs: [metric:time, change:refund]')
            graph = build_docs_graph(docs)
            self.assertEqual(['change:refund','metric:time'], graph['nodes'][0]['business_refs'])
            self.assertEqual([], graph['edges'])
            write_doc(path, 'feature:refund', 'business_refs: [../outside]')
            with self.assertRaisesRegex(ValueError, 'business_refs'):
                build_docs_graph(docs)

    def test_indexes_only_adr_feature_and_business_documents(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            docs = Path(temp_dir) / "docs"
            write_doc(docs / "adr" / "architecture.md", "adr:architecture")
            write_doc(
                docs / "feature" / "runner.md", "feature:runner",
                'edges: [{relation: references, target: "business:intent", read: must}]',
            )
            intent = docs / "business" / "intent.md"
            intent.parent.mkdir()
            intent.write_text("# Business Intent\n", encoding="utf-8")
            write_doc(docs / "specs" / "billing" / "design.md", "spec:billing")
            write_doc(docs / "PLAYBOOK.md", "doc:playbook")

            graph = build_docs_graph(docs)

            self.assertEqual(
                ["adr:architecture", "business:intent", "feature:runner"],
                [node["id"] for node in graph["nodes"]],
            )
            self.assertEqual(
                {"id": "business:intent", "type": "business", "title": "Business Intent",
                 "path": "docs/business/intent.md", "tags": []},
                graph["nodes"][1],
            )
            self.assertEqual(["business:intent"], graph["nodes"][2]["related_docs"]["must_read"])

    def test_sorts_nodes_and_edges_for_stable_compact_output(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            docs = Path(temp_dir) / "docs"
            write_doc(docs / "feature" / "z.md", "feature:z")
            write_doc(
                docs / "feature" / "a.md",
                "feature:a",
                'edges:\n  - relation: depends_on\n    target: "feature:z"',
            )

            graph = build_docs_graph(docs)

            self.assertEqual(["feature:a", "feature:z"], [node["id"] for node in graph["nodes"]])
            self.assertEqual(
                [{"source": "feature:a", "target": "feature:z", "relation": "depends_on"}],
                graph["edges"],
            )

    def test_rejects_duplicate_node_ids(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            docs = Path(temp_dir) / "docs"
            write_doc(docs / "feature" / "a.md", "feature:duplicate")
            write_doc(docs / "feature" / "b.md", "feature:duplicate")

            with self.assertRaisesRegex(ValueError, "Duplicate node_id"):
                build_docs_graph(docs)

    def test_rejects_unresolved_edge_targets(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            docs = Path(temp_dir) / "docs"
            write_doc(
                docs / "feature" / "a.md",
                "feature:a",
                'edges:\n  - relation: depends_on\n    target: "feature:missing"',
            )

            with self.assertRaisesRegex(ValueError, "Unresolved edge target"):
                build_docs_graph(docs)

    def test_extracts_list_relations_from_feature_micrograph(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            docs = Path(temp_dir) / "docs"
            feature = docs / "feature" / "runner.md"
            write_doc(feature, "feature:runner", doc_type="feature", include_micrograph=False)
            write_doc(docs / "adr" / "architecture.md", "adr:architecture")
            write_doc(docs / "adr" / "tests.md", "adr:tests")
            append_micrograph(
                feature,
                '{"node_id":"feature:runner","domain":"test","implements":["adr:architecture"],'
                '"tested_by":["adr:tests"],"entrypoints":[],"registration_files":[],'
                '"reference_files":[],"code_files":[],"test_files":[]}',
            )

            graph = build_docs_graph(docs)

            self.assertIn(
                {"source": "feature:runner", "target": "adr:architecture", "relation": "implements"},
                graph["edges"],
            )
            self.assertIn(
                {"source": "feature:runner", "target": "adr:tests", "relation": "tested_by"},
                graph["edges"],
            )

    def test_rejects_feature_without_micrograph(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            docs = Path(temp_dir) / "docs"
            write_doc(docs / "feature" / "runner.md", "feature:runner", include_micrograph=False)

            with self.assertRaisesRegex(ValueError, "Missing required feature micrograph"):
                build_docs_graph(docs)

    def test_rejects_feature_micrograph_without_routing_fields(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            docs = Path(temp_dir) / "docs"
            feature = docs / "feature" / "runner.md"
            write_doc(feature, "feature:runner", doc_type="feature", include_micrograph=False)
            append_micrograph(feature, '{"node_id":"feature:runner","domain":"test"}')

            with self.assertRaisesRegex(ValueError, "Missing micrograph field"):
                build_docs_graph(docs)

    def test_rejects_missing_and_duplicate_routing_paths(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            docs = Path(temp_dir) / "docs"
            feature = docs / "feature" / "runner.md"
            write_doc(feature, "feature:runner", doc_type="feature", include_micrograph=False)
            append_micrograph(
                feature,
                '{"node_id":"feature:runner","domain":"test","implements":[],"tested_by":[],'
                '"entrypoints":["src/missing.ts"],"registration_files":["src/missing.ts"],'
                '"reference_files":[],"code_files":[],"test_files":[]}',
            )

            with self.assertRaisesRegex(ValueError, "Duplicate routing path"):
                build_docs_graph(docs)

    def test_feature_node_macro_reading_policy_in_related_docs(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            docs = Path(temp_dir) / "docs"
            write_doc(docs / "adr" / "architecture.md", "adr:architecture")
            write_doc(docs / "adr" / "security.md", "adr:security")
            feature_edges = (
                "edges:\n"
                "  - relation: implements\n"
                '    target: "adr:architecture"\n'
                "    read: must\n"
                "  - relation: references\n"
                '    target: "adr:security"\n'
                "    read: optional\n"
                '    when: "Read when changing authorization, sensitive data, secrets, authentication, or trust boundaries."'
            )
            write_doc(docs / "feature" / "checkout.md", "feature:checkout", edges=feature_edges, doc_type="feature")

            graph = build_docs_graph(docs)

            feature_node = next(n for n in graph["nodes"] if n["id"] == "feature:checkout")
            self.assertEqual(
                {
                    "must_read": ["adr:architecture"],
                    "optional": [
                        {
                            "target": "adr:security",
                            "description": "Read when changing authorization, sensitive data, secrets, authentication, or trust boundaries.",
                        }
                    ],
                },
                feature_node.get("related_docs"),
            )

            # Omit related_docs from non-feature nodes
            adr_node = next(n for n in graph["nodes"] if n["id"] == "adr:architecture")
            self.assertNotIn("related_docs", adr_node)

            # Global edges unchanged, no read or when copied
            global_edges = graph["edges"]
            self.assertEqual(
                [
                    {"source": "feature:checkout", "target": "adr:architecture", "relation": "implements"},
                    {"source": "feature:checkout", "target": "adr:security", "relation": "references"},
                ],
                global_edges,
            )

    def test_rejects_optional_read_missing_when(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            docs = Path(temp_dir) / "docs"
            write_doc(docs / "adr" / "security.md", "adr:security")
            feature_edges = (
                "edges:\n"
                "  - relation: references\n"
                '    target: "adr:security"\n'
                "    read: optional"
            )
            write_doc(docs / "feature" / "checkout.md", "feature:checkout", edges=feature_edges, doc_type="feature")

            with self.assertRaisesRegex(ValueError, "Missing required 'when'"):
                build_docs_graph(docs)

    def test_rejects_feature_edge_without_target(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            docs = Path(temp_dir) / "docs"
            write_doc(
                docs / "feature" / "checkout.md",
                "feature:checkout",
                "edges:\n  - relation: references",
                doc_type="feature",
            )

            with self.assertRaisesRegex(ValueError, "Invalid edge target"):
                build_docs_graph(docs)

    def test_rejects_invalid_adr_and_business_edges(self) -> None:
        cases = (
            ("adr", 'edges: [{relation: unknown, target: "adr:architecture"}]',
             "Invalid edge relation"),
            ("business", "edges: [{relation: references}]", "Invalid edge target"),
        )
        for doc_type, edges, error in cases:
            with self.subTest(doc_type=doc_type), tempfile.TemporaryDirectory() as temp_dir:
                docs = Path(temp_dir) / "docs"
                write_doc(docs / "adr" / "architecture.md", "adr:architecture")
                write_doc(docs / doc_type / "policy.md", f"{doc_type}:policy", edges)

                with self.assertRaisesRegex(ValueError, error):
                    build_docs_graph(docs)

    def test_rejects_invalid_feature_read_value(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            docs = Path(temp_dir) / "docs"
            write_doc(docs / "adr" / "security.md", "adr:security")
            feature_edges = (
                "edges:\n"
                "  - relation: references\n"
                '    target: "adr:security"\n'
                "    read: later"
            )
            write_doc(docs / "feature" / "checkout.md", "feature:checkout", edges=feature_edges, doc_type="feature")

            with self.assertRaisesRegex(ValueError, "Invalid read value"):
                build_docs_graph(docs)

    def test_rejects_when_without_read_policy(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            docs = Path(temp_dir) / "docs"
            write_doc(docs / "adr" / "security.md", "adr:security")
            feature_edges = (
                "edges:\n"
                "  - relation: references\n"
                '    target: "adr:security"\n'
                '    when: "Read when changing authorization"'
            )
            write_doc(docs / "feature" / "checkout.md", "feature:checkout", edges=feature_edges, doc_type="feature")

            with self.assertRaisesRegex(ValueError, "specifies 'when' without"):
                build_docs_graph(docs)

    def test_rejects_optional_read_when_exceeds_300_chars(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            docs = Path(temp_dir) / "docs"
            write_doc(docs / "adr" / "security.md", "adr:security")
            long_when = "x" * 301
            feature_edges = (
                "edges:\n"
                "  - relation: references\n"
                '    target: "adr:security"\n'
                "    read: optional\n"
                f'    when: "{long_when}"'
            )
            write_doc(docs / "feature" / "checkout.md", "feature:checkout", edges=feature_edges, doc_type="feature")

            with self.assertRaisesRegex(ValueError, "exceeds 300 characters"):
                build_docs_graph(docs)

    def test_rejects_must_read_with_when(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            docs = Path(temp_dir) / "docs"
            write_doc(docs / "adr" / "architecture.md", "adr:architecture")
            feature_edges = (
                "edges:\n"
                "  - relation: implements\n"
                '    target: "adr:architecture"\n'
                "    read: must\n"
                '    when: "Should not be here"'
            )
            write_doc(docs / "feature" / "checkout.md", "feature:checkout", edges=feature_edges, doc_type="feature")

            with self.assertRaisesRegex(ValueError, "cannot include 'when'"):
                build_docs_graph(docs)

    def test_rejects_duplicate_routing_targets(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            docs = Path(temp_dir) / "docs"
            write_doc(docs / "adr" / "architecture.md", "adr:architecture")
            feature_edges = (
                "edges:\n"
                "  - relation: implements\n"
                '    target: "adr:architecture"\n'
                "    read: must\n"
                "  - relation: references\n"
                '    target: "adr:architecture"\n'
                "    read: must"
            )
            write_doc(docs / "feature" / "checkout.md", "feature:checkout", edges=feature_edges, doc_type="feature")

            with self.assertRaisesRegex(ValueError, "Duplicate routing target"):
                build_docs_graph(docs)

    def test_rejects_same_target_both_must_and_optional(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            docs = Path(temp_dir) / "docs"
            write_doc(docs / "adr" / "architecture.md", "adr:architecture")
            feature_edges = (
                "edges:\n"
                "  - relation: implements\n"
                '    target: "adr:architecture"\n'
                "    read: must\n"
                "  - relation: references\n"
                '    target: "adr:architecture"\n'
                "    read: optional\n"
                '    when: "Read when modifying architecture"'
            )
            write_doc(docs / "feature" / "checkout.md", "feature:checkout", edges=feature_edges, doc_type="feature")

            with self.assertRaisesRegex(ValueError, "both must and optional"):
                build_docs_graph(docs)

    def test_rejects_unresolved_routing_target(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            docs = Path(temp_dir) / "docs"
            feature_edges = (
                "edges:\n"
                "  - relation: implements\n"
                '    target: "adr:missing"\n'
                "    read: must"
            )
            write_doc(docs / "feature" / "checkout.md", "feature:checkout", edges=feature_edges, doc_type="feature")

            with self.assertRaisesRegex(ValueError, "Unresolved routing target"):
                build_docs_graph(docs)


if __name__ == "__main__":
    unittest.main()
