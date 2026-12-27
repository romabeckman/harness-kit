from __future__ import annotations

from pathlib import Path

import pytest

from helpers.paths import FIXTURES_DIR, REPO_ROOT, SKILLS_DIR, TESTS_DIR

__all__ = ["FIXTURES_DIR", "REPO_ROOT", "SKILLS_DIR", "TESTS_DIR"]


def pytest_collection_modifyitems(items: list[pytest.Item]) -> None:
    unit_dir = (TESTS_DIR / "unit").resolve()
    functional_dir = (TESTS_DIR / "functional").resolve()
    for item in items:
        path = Path(str(item.path)).resolve()
        if path.is_relative_to(unit_dir):
            item.add_marker(pytest.mark.unit)
        elif path.is_relative_to(functional_dir):
            item.add_marker(pytest.mark.functional)
