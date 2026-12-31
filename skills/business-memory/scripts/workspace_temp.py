"""Operation-scoped scratch files for integrated Business Memory writes."""
import argparse
import hashlib
import json
from pathlib import Path
import re
from uuid import uuid4

import memory_graph as graph
from memory_graph import require, safe

PACKAGE_STAGING_INPUTS = ('retrieved.json', 'projection.json', 'scaffold.json')


def protect(root):
    path = safe(root, '.gitignore')
    old = graph.index_bytes(path)
    data = old or b''
    lines = data.splitlines()
    cache = lines[-1:] in ([b'/.local-memory.toml'], [b'.local-memory.toml'])
    if (lines[:-1] if cache else lines)[-1:] == [b'/.temp/']:
        return
    newline = b'\r\n' if b'\r\n' in data else b'\n'
    if cache:
        prefix = data[:data.rfind(lines[-1])]
        updated = prefix + b'/.temp/' + newline + lines[-1] + newline
    else:
        updated = data + (newline if data and not data.endswith(b'\n') else b'') + b'/.temp/' + newline
    graph.atomic_write(path, updated, lambda: require(graph.index_bytes(path) == old, 'Ignore rules changed'), root=root)


def parent(root, change):
    kind, _, name = change.partition(':')
    require(kind == 'change' and graph.slug(name), 'Expected change:<id>')
    folder = safe(root, f'.temp/{name}')
    require(folder.resolve() == folder, 'Redirected temporary directory')
    return folder


def create(root, change):
    with graph.publication_lock(root):
        folder = parent(root, change) / uuid4().hex
        protect(root)
        folder.mkdir(parents=True, mode=0o700)
        (folder / '.owner').write_text(change + '/' + folder.name, encoding='utf8')
        return folder


def owned(root, change, folder):
    folder = folder.absolute()
    require(folder.parent == parent(root, change) and re.fullmatch('[0-9a-f]{32}', folder.name),
            'Expected an operation directory for this change')
    marker = safe(root, folder.relative_to(root) / '.owner')
    require(folder.resolve() == folder and marker.read_text(encoding='utf8') == change + '/' + folder.name,
            'Invalid operation owner')
    return folder


def input_folder(root, change, path, name):
    # Retain compatibility with external CLI callers. Never clean their paths.
    path = path.absolute()
    if not path.resolve().is_relative_to(root) and not path.is_relative_to(root):
        return None
    require(path.name == name and path.resolve() == path and not path.is_symlink(),
            f'Expected managed {name}')
    return owned(root, change, path.parent)


def capture(root, change, paths):
    folder = owned(root, change, paths[0].absolute().parent)
    files = {}
    has_package = False
    for path in paths:
        path = path.absolute()
        require(path.parent == folder and path.name in ('candidate.md', 'delta.json', 'reservation.json', 'package'),
                'Unexpected operation input')
        safe(folder, path.name)
        require(path.resolve() == path, 'Redirected input')
        if path.name == 'package':
            has_package = True
            from business_design import files as package_files
            for name, data in package_files(path).items():
                files['package/' + name] = hashlib.sha256(data).hexdigest()
        else:
            files[path.name] = hashlib.sha256(path.read_bytes()).hexdigest()
    if has_package:
        for name in PACKAGE_STAGING_INPUTS:
            extra = folder / name
            if extra.exists():
                require(extra.is_file() and not extra.is_symlink() and extra.resolve() == extra,
                        'Redirected staging input')
                files[name] = hashlib.sha256(extra.read_bytes()).hexdigest()
    return folder, files


def cleanup(root, change, folder):
    with graph.publication_lock(root):
        folder = owned(root, change, folder)
        receipt = safe(folder, '.published')
        require(receipt.is_file(), 'Unverified operation. Preserve for recovery.')
        files = json.loads(receipt.read_text(encoding='utf8'))
        require(isinstance(files, dict) and files, 'Invalid publication receipt')
        paths = []
        for name, digest in files.items():
            require(
                name in ('candidate.md', 'delta.json', 'reservation.json', *PACKAGE_STAGING_INPUTS)
                or name.startswith('package/'),
                'Unexpected cleanup target',
            )
            path = safe(folder, name)
            require(path.resolve() == path and path.is_relative_to(folder) and path != folder, 'Redirected cleanup target')
            if path.exists():
                require(hashlib.sha256(path.read_bytes()).hexdigest() == digest, 'Input changed after publication')
                paths.append(path)
        for path in paths:
            path.unlink()
        directories = set()
        for name in files:
            directory = (folder / name).parent
            while directory != folder:
                directories.add(directory)
                directory = directory.parent
        for directory in sorted(directories, key=lambda d: len(d.parts), reverse=True):
            if directory.is_dir() and not any(directory.iterdir()):
                directory.rmdir()
        require({p.name for p in folder.iterdir()} == {'.owner', '.published'}, 'Unrecognized files retained')
        receipt.unlink()
        (folder / '.owner').unlink()
        folder.rmdir()
        for directory in (folder.parent, folder.parent.parent):
            if not any(directory.iterdir()):
                directory.rmdir()


def finish(root, change, captured):
    if captured is None:
        return {}
    folder, files = captured
    try:
        owned(root, change, folder)
        with (folder / '.published').open('x', encoding='utf8') as stream:
            json.dump(files, stream)
        cleanup(root, change, folder)
        return {}
    except (OSError, ValueError) as error:
        return {'cleanupPending': str(folder), 'cleanupReason': str(error)}


def cancel(root, change, folder):
    with graph.publication_lock(root):
        folder = owned(root, change, folder)
        require([p.name for p in folder.iterdir()] == ['.owner'], 'Preserve nonempty operation')
        marker = folder / '.owner'
        marker.unlink()
        try:
            folder.rmdir()
        except OSError:
            with marker.open('x', encoding='utf8') as stream:
                stream.write(change + '/' + folder.name)
            raise
        for directory in (folder.parent, folder.parent.parent):
            if not any(directory.iterdir()):
                directory.rmdir()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('operation', choices=['create', 'inspect', 'recover', 'cleanup', 'cancel'])
    parser.add_argument('root', type=Path)
    parser.add_argument('change')
    parser.add_argument('--work', type=Path)
    args = parser.parse_args()
    root = args.root.resolve()
    try:
        folder = parent(root, args.change)
        result = {}
        if args.operation == 'create':
            result['work'] = str(create(root, args.change))
        elif args.operation == 'inspect':
            result['operations'] = [str(p) for p in folder.iterdir()] if folder.exists() else []
        else:
            require(args.work, 'Supply --work')
            work = owned(root, args.change, args.work)
            if args.operation == 'cancel':
                cancel(root, args.change, work)
            elif args.operation == 'cleanup':
                cleanup(root, args.change, work)
            else:
                result['files'] = sorted(p.name for p in work.iterdir())
                result['next'] = 'cleanup' if '.published' in result['files'] else 'verify and resume publication'
        print(json.dumps(dict(result, status='COMPLETED')))
    except (OSError, ValueError) as error:
        print(json.dumps(dict(status='BLOCKED', reason=str(error))))
        return 2
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
