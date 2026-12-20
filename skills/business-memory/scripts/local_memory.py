#!/usr/bin/env python3
"""Initialize the local preferences cache without modifying saved preferences."""
import argparse
import json
import subprocess
import tomllib
from pathlib import Path

from memory_graph import ROLES, atomic_write, publication_lock, require


CACHE_NAME = '.local-memory.toml'
IGNORE_RULE = b'/.local-memory.toml'


def validate_preferences(cache):
    require(cache.is_file() and not cache.is_symlink(), 'Expected a local cache file.')
    try:
        with cache.open('rb') as stream:
            preferences = tomllib.load(stream)
    except (ValueError, RecursionError):
        raise ValueError('Invalid local cache TOML.') from None
    actor = preferences.get('actor', {})
    require(isinstance(actor, dict), 'Expected an actor table.')
    require(isinstance(actor.get('prompt_disabled', False), bool), 'Expected a boolean prompt_disabled.')
    if 'role' in actor:
        role = actor['role']
        require(isinstance(role, str) and role in ROLES - {'ai-agent', 'unknown'}, 'Invalid human role.')


def initialize(root, check=False):
    require(root.is_dir(), 'The resolved business root must already exist.')
    cache = root / CACHE_NAME
    ignore = root / '.gitignore'
    with publication_lock(root):
        require(not cache.is_symlink() and not ignore.is_symlink(), 'Cache and .gitignore must be local files.')
        if check or cache.exists():
            validate_preferences(cache)
        in_git = any((directory / '.git').exists() for directory in (root, *root.parents))
        if in_git:
            tracked = subprocess.run(
                ['git', '-C', str(root), 'ls-files', '--', CACHE_NAME], check=True, capture_output=True
            )
            require(not tracked.stdout, f'{CACHE_NAME} is tracked in Git. Resolve that before using the cache.')

        original = ignore.read_bytes() if ignore.exists() else b''
        rules = original.splitlines()
        protected = bool(rules) and rules[-1] in (IGNORE_RULE, CACHE_NAME.encode())
        if check and not in_git:
            require(protected, 'Missing final cache ignore rule.')
        if not check and not protected:
            newline = b'\r\n' if b'\r\n' in original else b'\n'
            separator = newline if original and not original.endswith(b'\n') else b''

            def verify_ignore():
                current = ignore.read_bytes() if ignore.exists() else b''
                require(not ignore.is_symlink() and current == original, '.gitignore changed during setup. Retry.')

            atomic_write(ignore, original + separator + IGNORE_RULE + newline, verify_ignore)

        if in_git:
            ignored = subprocess.run(['git', '-C', str(root), 'check-ignore', '-q', '--', CACHE_NAME])
            require(ignored.returncode == 0, f'Git does not confirm that {CACHE_NAME} is ignored.')
        if check:
            return 'existing'
        try:
            with cache.open('x', encoding='utf-8') as stream:
                stream.write('# Local user preferences and checkout mappings.\n')
        except FileExistsError:
            validate_preferences(cache)
            return 'existing'
        return 'created'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('root', type=Path)
    parser.add_argument('--check', action='store_true', help='Verify an existing cache without writing.')
    args = parser.parse_args()
    try:
        result = initialize(args.root.resolve(), args.check)
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        print(json.dumps({'status': 'BLOCKED', 'reason': str(error)}))
        return 2
    print(json.dumps({'status': 'COMPLETED', 'cache': result}))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
