#!/usr/bin/env python3
"""Initialize the local preferences cache without modifying saved preferences."""
import argparse
import json
import subprocess
from pathlib import Path

from memory_graph import atomic_write, publication_lock, require


CACHE_NAME = '.local-memory.toml'
IGNORE_RULE = b'/.local-memory.toml'


def initialize(root):
    require(root.is_dir(), 'The resolved business root must already exist.')
    cache = root / CACHE_NAME
    ignore = root / '.gitignore'
    with publication_lock(root):
        require(not cache.is_symlink() and not ignore.is_symlink(), 'Cache and .gitignore must be local files.')
        require(not cache.exists() or cache.is_file(), f'{CACHE_NAME} is not a file.')
        in_git = any((directory / '.git').exists() for directory in (root, *root.parents))
        if in_git:
            tracked = subprocess.run(
                ['git', '-C', str(root), 'ls-files', '--', CACHE_NAME], check=True, capture_output=True
            )
            require(not tracked.stdout, f'{CACHE_NAME} is tracked in Git. Resolve that before using the cache.')

        original = ignore.read_bytes() if ignore.exists() else b''
        if (original.splitlines() or [b''])[-1] != IGNORE_RULE:
            newline = b'\r\n' if b'\r\n' in original else b'\n'
            separator = newline if original and not original.endswith(b'\n') else b''

            def verify_ignore():
                current = ignore.read_bytes() if ignore.exists() else b''
                require(not ignore.is_symlink() and current == original, '.gitignore changed during setup. Retry.')

            atomic_write(ignore, original + separator + IGNORE_RULE + newline, verify_ignore)

        if in_git:
            ignored = subprocess.run(['git', '-C', str(root), 'check-ignore', '-q', '--', CACHE_NAME])
            require(ignored.returncode == 0, f'Git does not confirm that {CACHE_NAME} is ignored.')
        try:
            with cache.open('x', encoding='utf-8') as stream:
                stream.write('# Local user preferences and checkout mappings.\n')
        except FileExistsError:
            require(cache.is_file() and not cache.is_symlink(), f'{CACHE_NAME} is not a local file.')
            return 'existing'
        return 'created'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('root', type=Path)
    args = parser.parse_args()
    try:
        result = initialize(args.root.resolve())
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        print(json.dumps({'status': 'BLOCKED', 'reason': str(error)}))
        return 2
    print(json.dumps({'status': 'COMPLETED', 'cache': result}))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
