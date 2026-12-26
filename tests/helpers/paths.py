from __future__ import annotations

from contextlib import contextmanager
import importlib.util
from pathlib import Path
import sys
from types import ModuleType
from typing import Iterator

REPO_ROOT = Path(__file__).resolve().parents[2]
SKILLS_DIR = REPO_ROOT / "skills"
TESTS_DIR = REPO_ROOT / "tests"
FIXTURES_DIR = TESTS_DIR / "fixtures"


def skill_dir(skill: str) -> Path:
    return SKILLS_DIR / skill


def skill_scripts_dir(skill: str) -> Path:
    return SKILLS_DIR / skill / "scripts"


def skill_script(skill: str, name: str) -> Path:
    filename = name if name.endswith(".py") else f"{name}.py"
    return skill_scripts_dir(skill) / filename


def fixture_path(*parts: str) -> Path:
    return FIXTURES_DIR.joinpath(*parts)


@contextmanager
def _skill_sys_path(scripts_dir: Path) -> Iterator[None]:
    entry = str(scripts_dir)
    already_present = entry in sys.path
    if not already_present:
        sys.path.insert(0, entry)
    try:
        yield
    finally:
        if not already_present and entry in sys.path:
            sys.path.remove(entry)


def load_skill_module(skill: str, module_name: str, *, alias: str | None = None) -> ModuleType:
    """Load a module from ``skills/<skill>/scripts`` without global ``sys.path`` pollution.

    Registers the module under ``alias or module_name`` so ``unittest.mock.patch``
    targets resolve reliably while avoiding collisions such as ``local_memory.py``.
    """
    scripts_dir = skill_scripts_dir(skill)
    script_path = scripts_dir / f"{module_name}.py"
    reg_name = alias or module_name
    existing = sys.modules.get(reg_name)
    if existing is not None:
        existing_file = getattr(existing, "__file__", None)
        if existing_file and Path(existing_file).resolve() == script_path.resolve():
            return existing
        if alias is None:
            raise ImportError(
                f"Module name collision for {reg_name!r}: already loaded from {existing_file!r}, "
                f"cannot also load {script_path!r} without an explicit alias."
            )

    spec = importlib.util.spec_from_file_location(reg_name, script_path)
    if spec is None or spec.loader is None:
        raise ImportError(f"Could not create module spec for {script_path}")

    module = importlib.util.module_from_spec(spec)
    sys.modules[reg_name] = module
    try:
        with _skill_sys_path(scripts_dir):
            spec.loader.exec_module(module)
    except Exception:
        sys.modules.pop(reg_name, None)
        raise
    return module
