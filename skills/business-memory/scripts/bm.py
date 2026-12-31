#!/usr/bin/env python3
"""Unified CLI facade for Business Memory scripts."""
import sys
from pathlib import Path

_SCRIPTS_DIR = Path(__file__).resolve().parent
if str(_SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(_SCRIPTS_DIR))

ROUTES = {
    'retrieve': ('memory_graph', lambda args: [args[0], '--retrieve', *args[1:]] if args else ['--retrieve']),
    'find': ('memory_graph', lambda args: [args[0], '--find', *args[1:]] if args else ['--find']),
    'check': ('memory_graph', lambda args: [args[0], '--check', *args[1:]] if args else ['--check']),
    'write': ('memory_graph', lambda args: [args[0], '--write', *args[1:]] if args else ['--write']),
    'coverage': ('memory_graph', lambda args: [args[0], '--coverage', *args[1:]] if args else ['--coverage']),
    'pending': ('memory_graph', lambda args: [args[0], '--pending', *args[1:]] if args else ['--pending']),
    'snapshot': ('initiative_memory', lambda args: ['snapshot', *args]),
    'checkpoint': ('initiative_memory', lambda args: ['publish-checkpoint', *args]),
    'reconcile-baseline': ('initiative_memory', lambda args: ['reconcile-baseline', *args]),
    'initiative': ('initiative_memory', lambda args: args),
    'handoff': ('handoff', lambda args: args),
    'design': ('business_design', lambda args: args),
    'temp': ('workspace_temp', lambda args: args),
    'delete': ('change_lifecycle', lambda args: args),
    'setup': ('setup_memory', lambda args: args),
}

USAGE = """usage: bm.py <command> [args...]

Unified Business Memory CLI facade.

commands:
  retrieve <root> [flags]           Scoped/change/impact retrieval or catalog (memory_graph.py --retrieve)
  find <root> <term>...             Metadata search (memory_graph.py --find)
  check <root> [flags]              Read-only structure/baseline validation (memory_graph.py --check)
  write <root> [flags]              Build and verify derived indexes (memory_graph.py --write)
  coverage <root> [flags]           Graph reachability & staging audit (memory_graph.py --coverage)
  pending <root> [flags]            Active hygiene/change/domain pending items (memory_graph.py --pending)
  snapshot <root> change:<id>       Current initiative revision & fingerprint (initiative_memory.py snapshot)
  checkpoint <root> change:<id> ... Atomic checkpoint-only / M09 publish (initiative_memory.py publish-checkpoint)
  reconcile-baseline <root> <id>    Atomic baseline fingerprint update (initiative_memory.py reconcile-baseline)
  initiative <op> <root> <id> ...   Initiative bootstrap/retrieve/publish (initiative_memory.py)
  handoff <root> <change.md> ...    Handoff audit or intake check (handoff.py)
  design <op> <root> <id> ...       PBB & UI prototype publication (business_design.py)
  temp <op> <root> <id> ...         Managed .temp operation lifecycle (workspace_temp.py)
  delete <op> <root> <id> ...       Transactional change deletion (change_lifecycle.py)
  setup <root> --entry-root <dir>   Initialize root orientation, indexes & cache (setup_memory.py)

Pass --help after a subcommand for its full flags.
"""


def main(argv=None):
    args = list(sys.argv[1:] if argv is None else argv)
    if not args or args[0] in ('-h', '--help'):
        print(USAGE.strip())
        return 0
    command, rest = args[0], args[1:]
    if command not in ROUTES:
        print(f'Unknown command: {command}\n\n{USAGE.strip()}', file=sys.stderr)
        return 2
    module_name, transform = ROUTES[command]
    # Forward --help directly to underlying parser without rewriting positional root
    if rest and rest[0] in ('-h', '--help'):
        forwarded = rest
    else:
        forwarded = transform(rest)
    module = __import__(module_name)
    saved_argv = sys.argv
    sys.argv = [f'bm.py {command}', *forwarded]
    try:
        code = module.main()
        return 0 if code is None else int(code)
    except SystemExit as exc:
        if isinstance(exc.code, int):
            return exc.code
        return 0 if exc.code is None else 1
    finally:
        sys.argv = saved_argv


if __name__ == '__main__':
    raise SystemExit(main())
