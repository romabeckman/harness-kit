#!/usr/bin/env python3
"""Compatibility entry point for Business Memory cache setup."""
from pathlib import Path
from runpy import run_path


_script = Path(__file__).resolve().parents[2] / 'local-memory/scripts/local_memory.py'
_implementation = run_path(str(_script))
initialize = _implementation['initialize']
configure_business_memory = _implementation['configure_business_memory']

if __name__ == '__main__':
    raise SystemExit(_implementation['legacy_main']())
