"""Import, export and verify one initiative's Business Design attachments."""
import argparse
import hashlib
import json
import os
import re
from pathlib import Path
from urllib.parse import unquote, quote

import memory_graph as graph
from memory_graph import require, safe, slug

PROTOTYPES = '03-product/design/prototypes'
LINK = re.compile(r'''(?P<prefix>\]\(|\b(?:src|href)=["']|url\(["']?)(?P<target>[^"'\s)]+)''', re.I)
IGNORE = {'.git', '__pycache__', 'node_modules', '.cache'}


def locations(change, package):
    name = change.removeprefix('change:')
    return graph.backlog_dir(change, package), f'{PROTOTYPES}/{name}'


def read_backlog(up, package, canonical):
    legacy = f'{graph.LEGACY_BACKLOG_ROOT}/{package}'
    if package != 'none' and up.get('pbb_id') == package and up.get('artifact', '').endswith(f':{legacy}/PBB.md'):
        return legacy
    return canonical


def files(root):
    if not root.exists():
        return {}
    require(root.is_dir() and not root.is_symlink(), f'Invalid directory: {root}')
    result = {}
    for directory, folders, names in os.walk(root, onerror=raise_error):
        folders[:] = sorted(set(folders) - IGNORE)
        for name in folders + names:
            item = Path(directory) / name
            safe(root, item.relative_to(root))
        for name in sorted(names):
            item = Path(directory) / name
            require(item.is_file(), f'Invalid file: {item}')
            result[item.relative_to(root).as_posix()] = item.read_bytes()
    return result


def raise_error(error):
    raise error


def check_owner(records, change, package):
    if package != 'none':
        for key, other in records.items():
            if key != change:
                require((other.get('upstream') or {}).get('pbb_id') != package, f'Package already owned by {key}')


def snapshot(root, change, package):
    backlog, prototypes = locations(change, package)
    records, _ = graph.compile_domain(root)
    require(change in records and not records[change]['archived'], 'Unknown or archived change')
    check_owner(records, change, package)
    digest = hashlib.sha256()
    for key, record in sorted(records.items()):
        relevant = not record['scopes'] or set(record['scopes']).intersection(records[change]['scopes'])
        if key == change or (record['type'] != 'change' and relevant):
            digest.update(f"{key}:{record['fingerprint']}\n".encode())

    paths = [prototypes]
    if package != 'none':
        source = read_backlog(records[change].get('upstream') or {}, package, backlog)
        paths.extend(sorted({source, backlog}))
    for path in paths:
        for name, data in sorted(files(safe(root, path)).items()):
            digest.update(f'{path}/{name}\0'.encode())
            digest.update(hashlib.sha256(data).digest())
    return digest.hexdigest()


def transform(source, destination, mapping):
    """Map local references between the working layout and the persisted layout."""
    data = source.read_bytes()
    if source.suffix.lower() not in {'.md', '.html', '.css', '.svg'}:
        return data

    def rewrite(match):
        target = match['target']
        if target.startswith(('#', '//', 'data:', 'mailto:', 'http:', 'https:', 'tel:')):
            return match[0]
        path = re.split('[?#]', target, 1)[0]
        if not path:
            return match[0]
        original = (source.parent / unquote(path)).resolve()
        if original.is_dir() and original / 'README.md' in mapping:
            original = original / 'README.md'
        require(original in mapping, f'Unresolved link in {source}: {target}')
        relative = os.path.relpath(mapping[original], destination.parent)
        return match['prefix'] + quote(Path(relative).as_posix(), safe='/.-_') + target[len(path):]

    text = LINK.sub(rewrite, data.decode('utf8'))
    if source.suffix.lower() == '.md' and 'docs/pbb/' in text:
        for old, new in mapping.items():
            if '/docs/pbb/' in old.as_posix():
                working = old.as_posix().split('/docs/pbb/')[-1]
                for base in (graph.BACKLOG_ROOT, PROTOTYPES):
                    if f'/{base}/' in new.as_posix():
                        relative = new.as_posix().rsplit(f'/{base}/', 1)[1]
                        text = text.replace('docs/pbb/' + working, f'{base}/{relative}')
    return text.encode('utf8')


def package_map(root, change, package, work, names, *, reading=None):
    backlog, prototypes = locations(change, package)
    if reading:
        backlog = read_backlog(reading, package, backlog)
    result = {}
    for name in names:
        if name.startswith('ui-prototype/'):
            variant = name.split('/', 2)
            require(len(variant) == 3 and slug(variant[1]), f'Invalid variant: {name}')
            path = f'{prototypes}/{variant[1]}/{variant[2]}'
        else:
            require(package != 'none', 'Standalone work must use ui-prototype/<slug>/')
            path = f'{backlog}/{name}'
        result[safe(work, name)] = safe(root, path)
    return result


def verify(root, change):
    records, graphs = graph.compile_domain(root)
    require(change in records, 'Unknown change')
    record = records[change]
    require(record['type'] == 'change', 'Expected a change record')
    up = record.get('upstream') or {}
    package = up.get('pbb_id', 'none')
    backlog, prototypes = locations(change, package)
    check_owner(records, change, package)
    if package == 'none':
        require(up.get('artifact', 'none') == 'none', 'Unexpected standalone Artifact')
    else:
        path = graph._validate_artifact_locator(up['artifact'], up['artifact_availability'] == 'shared')
        backlog = read_backlog(up, package, backlog)
        require(path == f'{backlog}/PBB.md', 'Artifact requires Business Design migration')
        entry = safe(root, path)
        require(entry.is_file() and 'PBB-Contract: 2' in entry.read_text(encoding='utf8'), f'Invalid {entry}')
    detail = up.get('prototype_detail') or {}
    if 'path' in detail:
        path = detail['path']
        parts = path.split('/')
        require(len(parts) == 6 and path.startswith(prototypes + '/') and slug(parts[-2])
                and parts[-1] == 'README.md', 'Invalid change prototype')
        for name in ('README.md', 'index.html'):
            require(safe(root, f'{prototypes}/{parts[-2]}/{name}').is_file(), f'Missing {name}')
        if up['phases']['handoff'] == 'completed':
            require(detail['review_status'] == 'reviewed', 'Prototype review required')
    if up.get('phases', {}).get('handoff') == 'completed':
        graph.verify_change_live_baseline(records, graphs, change)
    paths = [prototypes] if package == 'none' else [backlog, prototypes]
    managed = {}
    for base in paths:
        for name in files(safe(root, base)):
            file = safe(root, f'{base}/{name}')
            managed[file] = file
    for file in managed:
        transform(file, file, managed)
        if file.name == 'README.md' and file.parent.parent == root / prototypes:
            require(file.with_name('index.html').is_file(), f'Missing index.html beside {file}')


def export(root, change, package, work):
    require(not work.exists() and not work.is_relative_to(root), 'Use a fresh external destination')
    with graph.publication_lock(root):
        token = snapshot(root, change, package)
        up = graph.compile_domain(root)[0][change].get('upstream') or {}
        require(package == up.get('pbb_id', 'none'), 'Package identity mismatch')
        verify(root, change)
        backlog, prototypes = locations(change, package)
        backlog = read_backlog(up, package, backlog)
        names = list(files(safe(root, backlog))) if package != 'none' else []
        names.extend('ui-prototype/' + name for name in files(safe(root, prototypes)))
        mapping = package_map(root, change, package, work, names, reading=up)
        reverse = {target: source for source, target in mapping.items()}
        output = {target: transform(source, target, reverse) for source, target in reverse.items()}
        require(snapshot(root, change, package) == token, 'Source changed during export')
        work.mkdir(parents=True)
        for target, data in output.items():
            target.parent.mkdir(parents=True, exist_ok=True)
            with target.open('xb') as stream:
                stream.write(data)
        return token


def publish(root, change, package, work, candidate, token):
    require(work.is_dir() and not work.is_relative_to(root) and not root.is_relative_to(work),
            'Use an external working package')
    require(not candidate.resolve().is_relative_to(work), 'Keep the candidate outside the package')
    with graph.publication_lock(root):
        current = snapshot(root, change, package)
        record = graph.compile_domain(root)[0][change]
        previous = record.get('upstream') or {}
        source = files(work)
        if package != 'none':
            require('PBB.md' in source, 'Missing PBB.md')
        for name in source:
            if name.startswith('ui-prototype/'):
                folder = '/'.join(name.split('/')[:2])
                for required in ('README.md', 'index.html'):
                    require(f'{folder}/{required}' in source, f'Missing {folder}/{required}')
        mapping = package_map(root, change, package, work, source)
        output = {target: transform(path, target, mapping) for path, target in mapping.items()}
        change_path = safe(root, record['path'])
        output[change_path] = graph.stamp_history(
            change_path.read_text(encoding='utf8'), candidate.read_bytes().decode('utf8')
        ).encode('utf8')
        from initiative_memory import check_acceptance, read_pointer
        draft = output[change_path].decode('utf8').replace('\r\n', '\n')
        require(read_pointer(draft) ==
                (record.get('initiative_head'), record.get('initiative_revision')),
                'Preserve the initiative pointer in the change candidate')
        for target, data in output.items():
            if target.suffix.lower() == '.md':
                require(b'docs/pbb/' not in data.replace(b'\\', b'/'), f'Working package reference in {target}')
        original = {path: graph.index_bytes(path) for path in output}
        if current != token:
            require(original == output, 'Business Design changed')
            verify(root, change)
            graph.publish_indexes(root)
            return current
        proposed = graph.read_record(root, change_path, content=draft).get('upstream') or {}
        check_acceptance(previous.get('phases', {}), proposed.get('phases', {}))
        if package != 'none' and previous.get('pbb_id') == package:
            backlog = locations(change, package)[0]
            if read_backlog(previous, package, backlog) != backlog:
                require(not files(safe(root, backlog)), 'Migration destination already exists')
        if package != 'none' and previous.get('pbb_id') != package:
            require(not files(safe(root, locations(change, package)[0])), 'Package destination already exists')
        require(files(work) == source and snapshot(root, change, package) == token, 'Inputs changed')
        before = {}
        try:
            for path, data in output.items():
                old = original[path]
                if old == data:
                    continue

                def unchanged():
                    require(graph.index_bytes(path) == old, f'Concurrent edit: {path}')

                graph.atomic_write(path, data, unchanged)
                before[path] = old
            updated = graph.read_record(root, change_path)
            require(updated['id'] == change, 'Change identity mismatch')
            up = updated.get('upstream') or {}
            require(up.get('pbb_id') == package, 'Package identity mismatch')
            if package != 'none':
                require(up['artifact'].endswith(f':{graph.backlog_dir(change, package)}/PBB.md'),
                        'Expected canonical change PBB destination')
            if any(name.startswith('ui-prototype/') for name in source):
                references = {row['path'] for row in updated.get('prototype_history', [])}
                references.add((up.get('prototype_detail') or {}).get('path'))
                for name, target in mapping.items():
                    if name.name == 'README.md' and name.parent.parent == work / 'ui-prototype':
                        require(target.relative_to(root).as_posix() in references, f'Untracked variant: {name}')
            require(up['checkpoint_revision'] == previous.get('checkpoint_revision', 0) + 1,
                    'Expected one checkpoint revision')
            verify(root, change)
            require(all(graph.index_bytes(path) == data for path, data in output.items()), 'Concurrent edit')
            graph.publish_indexes(root)
        except (OSError, ValueError, KeyboardInterrupt):
            for path, old in reversed(list(before.items())):
                require(graph.index_bytes(path) == output[path], f'Concurrent edit during recovery: {path}')
                if old is None:
                    path.unlink()
                else:
                    graph.atomic_write(path, old, lambda: None)
            graph.publish_indexes(root)
            raise
        return snapshot(root, change, package)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('operation', choices=['snapshot', 'export', 'publish', 'verify'])
    parser.add_argument('root', type=Path)
    parser.add_argument('change')
    parser.add_argument('package')
    parser.add_argument('--work', type=Path)
    parser.add_argument('--candidate', type=Path)
    parser.add_argument('--expect')
    args = parser.parse_args()
    common = (args.root.resolve(), args.change, args.package)
    try:
        if args.operation in {'export', 'publish'}:
            require(args.work is not None, 'Missing --work')
            work = args.work.resolve()
        if args.operation == 'export':
            token = export(*common, work)
        elif args.operation == 'publish':
            require(args.candidate and args.expect, 'Missing --candidate or --expect')
            token = publish(*common, work, args.candidate, args.expect)
        else:
            if args.operation == 'verify':
                verify(common[0], args.change)
                up = graph.compile_domain(common[0])[0][args.change].get('upstream') or {}
                require(up.get('pbb_id', 'none') == args.package, 'Package identity mismatch')
            token = snapshot(*common)
        print(json.dumps({'status': 'COMPLETED', 'fingerprint': token}))
    except (ValueError, OSError) as error:
        print(json.dumps({'status': 'BLOCKED', 'reason': str(error)}))
        return 2
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
