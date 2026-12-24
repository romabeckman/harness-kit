#!/usr/bin/env python3
"""Initialize the local preferences cache without modifying saved preferences."""
import argparse
import json
import os
import re
import subprocess
import sys
import tomllib
from contextlib import ExitStack
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'business-memory/scripts'))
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
    return preferences


def initialize(root, check=False, changed=None):
    with publication_lock(root):
        return prepare_cache(root, check, changed=changed)


def prepare_cache(root, check=False, create=True, changed=None):
    require(root.is_dir(), 'The resolved business root must already exist.')
    cache = root / CACHE_NAME
    ignore = root / '.gitignore'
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
        if changed is not None:
            changed.append(str(ignore))

    if in_git:
        ignored = subprocess.run(['git', '-C', str(root), 'check-ignore', '-q', '--', CACHE_NAME])
        require(ignored.returncode == 0, f'Git does not confirm that {CACHE_NAME} is ignored.')
    if check:
        return 'existing'
    if not create:
        return None
    try:
        with cache.open('x', encoding='utf-8') as stream:
            stream.write('# Local user preferences and checkout mappings.\n')
    except FileExistsError:
        validate_preferences(cache)
        return 'existing'
    if changed is not None:
        changed.append(str(cache))
    return 'created'


def legacy_main():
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


def is_business_root(root):
    return (root / '.digest.md').is_file() and (root / '00-project-status/overview.md').is_file()


def rooted_path(root, value):
    require(isinstance(value, str) and value.strip(), 'Expected a nonempty cache path.')
    candidate = Path(value)
    require(not candidate.anchor or candidate.is_absolute(), 'Expected an absolute or plain relative path.')
    return (root / candidate).resolve()


def project_id(value):
    require(isinstance(value, str) and re.fullmatch(r'project:[a-z0-9][a-z0-9_-]*', value),
            'Expected a federated project ID.')
    return value


def mapping(data, key):
    result = data.get(key, {})
    require(isinstance(result, dict), f'Expected a {key} table.')
    return result


def project_entries(root, data):
    projects = mapping(data, 'projects')
    return {key: str(rooted_path(root, value.get('path') if isinstance(value, dict) else value))
            for key, value in projects.items() if key.startswith('project:')}


def read_cache(root):
    cache = root / CACHE_NAME
    require(not cache.is_symlink(), 'Expected a local cache file.')
    if not cache.exists():
        return {}
    prepare_cache(root, check=True)
    return validate_preferences(cache)


def resolve(root, check):
    if is_business_root(root):
        owner = business_cache_owner(root)
        owner_data = read_cache(owner)
        return {'status': 'COMPLETED', 'businessRoot': str(root), 'projectId': None,
                'projects': project_entries(owner, owner_data)}
    data = read_cache(root)
    workspace_target = mapping(data, 'business-memory').get('path')
    if workspace_target is not None:
        business = rooted_path(root, workspace_target)
        identity = mapping(data, 'project').get('id')
        result = {'status': 'COMPLETED', 'businessRoot': str(business),
                  'projectId': project_id(identity) if identity is not None else None,
                  'projects': project_entries(root, data)}
        if check:
            require(is_business_root(business), 'Linked Business Memory is missing or invalid.')
            require(business.parent == root, 'Business Memory must be a direct child of the entry root.')
            if result['projectId'] is not None:
                project_target = mapping(data, 'business_memory').get('path')
                require(project_target is not None and rooted_path(root, project_target) == business,
                        'Project Business Memory link is missing or differs.')
                projects = result['projects']
                require(result['projectId'] in projects and Path(projects[result['projectId']]) == root,
                        'Reverse project mapping is missing or differs.')
        return result
    target = mapping(data, 'business_memory').get('path')
    if target is None:
        return {'status': 'MISSING', 'reason': 'No Business Memory link in this project.'}
    business = rooted_path(root, target)
    identity = project_id(mapping(data, 'project').get('id'))
    result = {'status': 'COMPLETED', 'businessRoot': str(business), 'projectId': identity, 'projects': {}}
    if check:
        require(is_business_root(business), 'Linked Business Memory is missing or invalid.')
        owner = business_cache_owner(business)
        workspace_root_project = owner == root and business.parent == root
        require(not root.is_relative_to(business)
                and (not business.is_relative_to(root) or workspace_root_project), 'Roots overlap.')
        projects = project_entries(owner, read_cache(owner))
        require(identity in projects and Path(projects[identity]) == root,
                'Reverse project mapping is missing or differs.')
        result['projects'] = projects
    return result


def relative_path(owner, target):
    try:
        return Path(os.path.relpath(target, owner)).as_posix()
    except ValueError:
        return target.as_posix()


def business_cache_owner(business):
    """Use the workspace cache when its direct child is this Business Memory root."""
    owner = business.parent
    cache = owner / CACHE_NAME
    if not cache.exists():
        return business
    data = read_cache(owner)
    target = mapping(data, 'business-memory').get('path')
    if target is None:
        return business
    require(rooted_path(owner, target) == business,
            'Workspace Business Memory mapping differs from the resolved root.')
    return owner


def update_table(document, path, heading, key, value):
    data = tomllib.loads(document)
    table = data
    for segment in path:
        table = mapping(table, segment)
    if table.get(key) == value:
        return document
    lines = document.splitlines(keepends=True)
    header = next((i for i, line in enumerate(lines) if line.strip() == heading), None)
    assignment = f'{key} = {json.dumps(value, ensure_ascii=False)}\n'
    if header is None:
        updated = document.rstrip('\r\n') + f'\n\n{heading}\n{assignment}'
    else:
        end = next((i for i in range(header + 1, len(lines)) if lines[i].lstrip().startswith('[')), len(lines))
        index = next((i for i in range(header + 1, end)
                      if re.match(rf'\s*{key}\s*=', lines[i])), None)
        if index is None:
            lines.insert(header + 1, assignment)
        else:
            lines[index] = assignment
        updated = ''.join(lines)
    expected = data
    for segment in path:
        expected = expected.setdefault(segment, {})
    expected[key] = value
    require(tomllib.loads(updated) == data, 'Cache layout cannot be edited without changing unrelated data.')
    return updated


def configure_business_memory(entry_root, business, changed):
    """Map a Business Memory directory from the workspace's local cache."""
    require(is_business_root(business), 'Expected a verified Business Memory root.')
    require(entry_root != business and business.parent == entry_root,
            'Business Memory must be a direct child of the entry root.')
    with publication_lock(entry_root):
        prepare_cache(entry_root, check=True)
        data = read_cache(entry_root)
        previous = mapping(data, 'business-memory').get('path')
        expected = relative_path(entry_root, business)
        if previous is not None:
            require(rooted_path(entry_root, previous) == business,
                    'Workspace is mapped to another Business Memory root.')
        cache = entry_root / CACHE_NAME
        snapshot = cache.read_bytes()
        document = update_table(snapshot.decode('utf-8'), ('business-memory',),
                                '[business-memory]', 'path', expected)
        updated = document.encode('utf-8')
        if updated == snapshot:
            return expected

        def verify():
            require(not cache.is_symlink(), 'Cache changed during Business Memory setup.')
            require(cache.read_bytes() == snapshot, 'Cache changed during Business Memory setup. Retry.')

        atomic_write(cache, updated, verify)
        changed.append(str(cache))
        return expected


def link(root, business, identity, replace, changed, entry_root=None):
    require(is_business_root(business), 'Expected a verified Business Memory root.')
    require(not is_business_root(root), 'A Business Memory root cannot be linked as a project.')
    identity = project_id(identity)
    if entry_root is not None:
        require(entry_root.is_dir(), 'The entry root must be an existing directory.')
        require(root == entry_root or root.is_relative_to(entry_root),
                'The project checkout must be inside the selected entry root.')
        require(business.parent == entry_root,
                'Business Memory must be a direct child of the selected entry root.')
        entry_data = read_cache(entry_root)
        entry_target = mapping(entry_data, 'business-memory').get('path')
        require(entry_target is not None and rooted_path(entry_root, entry_target) == business,
                'The entry root does not map this Business Memory root.')
        owner = entry_root
    else:
        owner = business_cache_owner(business)
    workspace_root_project = owner == root and business.parent == root
    require(not root.is_relative_to(business)
            and (not business.is_relative_to(root) or workspace_root_project),
            'A project root cannot be nested inside Business Memory. A workspace root may contain its direct-child memory.')
    with ExitStack() as locks:
        for directory in sorted({root, owner}):
            locks.enter_context(publication_lock(directory))
        project_data, business_data = read_cache(root), read_cache(owner)
        if owner != business:
            workspace_target = mapping(business_data, 'business-memory').get('path')
            require(workspace_target is not None and rooted_path(owner, workspace_target) == business,
                    'Workspace Business Memory mapping changed during link setup. Retry resolution.')
        previous = mapping(project_data, 'business_memory').get('path')
        previous_id = mapping(project_data, 'project').get('id')
        require(previous_id in (None, identity), 'Project cache names a different federated ID.')
        if previous is not None:
            previous_root = rooted_path(root, previous)
            require(previous_root == business or (replace and not previous_root.exists()),
                    'Project is linked to another memory. Confirm a moved root or resolve the existing association.')
        existing = project_entries(owner, business_data).get(identity)
        require(existing is None or Path(existing) == root or replace,
                'Project mapping already exists. Confirm replacement.')
        project_cache, business_cache = root / CACHE_NAME, owner / CACHE_NAME
        snapshots = {cache: cache.read_bytes() if cache.exists() else None
                     for cache in (project_cache, business_cache)}
        project_document = update_table((snapshots[project_cache] or b'').decode('utf-8'),
                                        ('business_memory',), '[business_memory]', 'path',
                                        relative_path(root, business))
        project_document = update_table(project_document, ('project',), '[project]', 'id', identity)
        if project_cache == business_cache:
            business_document = update_table(project_document, ('projects', identity),
                                             f'[projects."{identity}"]', 'path', relative_path(owner, root))
            writes = ((project_cache, business_document),)
        else:
            business_document = update_table((snapshots[business_cache] or b'').decode('utf-8'),
                                             ('projects', identity), f'[projects."{identity}"]', 'path',
                                             relative_path(owner, root))
            writes = ((business_cache, business_document), (project_cache, project_document))
        for directory in sorted({root, owner}):
            prepare_cache(directory, create=False, changed=changed)
        for cache, document in writes:
            updated = document.encode('utf-8')
            if updated == snapshots[cache]:
                continue

            def verify():
                require(not cache.is_symlink(), 'Cache changed during link setup.')
                current = cache.read_bytes() if cache.exists() else None
                require(current == snapshots[cache], 'Cache changed during link setup. Retry resolution.')

            atomic_write(cache, updated, verify)
            changed.append(str(cache))
        return resolve(root, check=True)


def main():
    parser = argparse.ArgumentParser(description='Manage local Business Memory and project links.')
    parser.add_argument('operation', choices=('resolve', 'check', 'setup', 'link'))
    parser.add_argument('root', type=Path)
    parser.add_argument('--business-root', type=Path)
    parser.add_argument('--entry-root', type=Path)
    parser.add_argument('--project-id')
    parser.add_argument('--replace', action='store_true')
    args = parser.parse_args()
    changed = []
    try:
        root = args.root.resolve(strict=True)
        require(root.is_dir(), 'Expected an existing directory.')
        if args.operation == 'link':
            require(args.business_root is not None, 'Business Memory root is required.')
            entry_root = args.entry_root.resolve(strict=True) if args.entry_root is not None else None
            payload = link(root, args.business_root.resolve(strict=True), args.project_id, args.replace,
                           changed, entry_root)
        elif args.operation == 'setup':
            payload = {'status': 'COMPLETED', 'cache': initialize(root, changed=changed)}
            if args.business_root is not None:
                business = args.business_root.resolve(strict=True)
                payload['businessRoot'] = str(business)
                payload['businessMemoryPath'] = configure_business_memory(root, business, changed)
        else:
            payload = resolve(root, check=args.operation == 'check')
    except (OSError, ValueError, RuntimeError, subprocess.CalledProcessError) as error:
        reason = 'Unsupported or invalid cache TOML.' if isinstance(error, tomllib.TOMLDecodeError) else str(error)
        payload = {'status': 'BLOCKED', 'reason': reason}
    payload['changedFiles'] = changed
    print(json.dumps(payload))
    return 2 if payload['status'] == 'BLOCKED' else 0


if __name__ == '__main__':
    raise SystemExit(main())
