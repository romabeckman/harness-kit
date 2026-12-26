"""Import, export and verify one initiative's Business Design attachments."""
import argparse
import hashlib
from html.parser import HTMLParser
import json
import os
import re
from pathlib import Path
from urllib.parse import unquote, quote

import memory_graph as graph
import workspace_temp as temp
from memory_graph import require, safe, slug

PROTOTYPES = '03-product/design/prototypes'
LINK = re.compile(r'''(?P<prefix>\]\(|\b(?:src|href)=["']|url\(["']?)(?P<target>[^"'\s)]+)''', re.I)
VCS_NAMES = {'.git', '.hg', '.svn', '.bzr', 'cvs', '_darcs'}
ALLOWED_SUFFIXES = {
    '.md', '.html', '.htm', '.css', '.svg',
    '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.avif',
    '.woff', '.woff2', '.ttf', '.otf',
    '.js', '.mjs', '.cjs', '.json', '.txt', '.csv', '.pdf', '.mmd',
}
SENSITIVE_DATA_STEMS = re.compile(
    r'^(?:credentials|secrets?|service[-_]?account|auth|tokens?|apikeys?|api[-_]?keys?|env|dotenv)(?:[-_.].*)?$',
    re.I,
)
SECRET_CONTENT = re.compile(
    rb'-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----'
    rb'|AKIA[0-9A-Z]{16}'
    rb'|gh[pousr]_[A-Za-z0-9]{36}'
    rb'|sk_live_[A-Za-z0-9]{20,}'
    rb'|xox[baprs]-[A-Za-z0-9-]{10,}'
)
TEXT_SCAN_SUFFIXES = {'.md', '.html', '.htm', '.css', '.svg', '.js', '.mjs', '.cjs', '.json', '.txt', '.csv', '.mmd'}
STATIC_FORBIDDEN_TAGS = {
    'script', 'iframe', 'frame', 'frameset', 'object', 'embed', 'applet',
    'base', 'foreignobject', 'animate', 'animatemotion', 'animatetransform',
    'set', 'handler', 'listener',
}
URL_ATTRS = {
    'href', 'xlink:href', 'src', 'action', 'formaction', 'data',
    'poster', 'background', 'codebase', 'cite', 'ping', 'srcset',
}
DANGEROUS_SCHEMES = ('javascript:', 'vbscript:', 'data:')
DANGEROUS_CSS = re.compile(r'(?:javascript|vbscript|data)\s*:|expression\s*\(|-moz-binding\s*:', re.I)
CSS_COMMENTS = re.compile(r'/\*.*?\*/', re.S)


def locations(change, package):
    name = change.removeprefix('change:')
    return graph.backlog_dir(change, package), f'{PROTOTYPES}/{name}'


def read_backlog(up, package, canonical):
    legacy = f'{graph.LEGACY_BACKLOG_ROOT}/{package}'
    if package != 'none' and up.get('pbb_id') == package and up.get('artifact', '').endswith(f':{legacy}/PBB.md'):
        return legacy
    return canonical


def validate_attachment(rel_path, data=None):
    parts = Path(rel_path).parts
    for part in parts:
        require(part.lower() not in VCS_NAMES, f'VCS metadata not allowed: {rel_path}')
        require(not part.startswith('.'), f'Hidden path not allowed: {rel_path}')
    suffix = Path(rel_path).suffix.lower()
    require(suffix in ALLOWED_SUFFIXES, f'Disallowed file type: {rel_path}')
    if suffix in {'.json', '.txt', '.csv'}:
        require(not SENSITIVE_DATA_STEMS.fullmatch(Path(rel_path).stem), f'Sensitive file name not allowed: {rel_path}')
    if data is not None and suffix in TEXT_SCAN_SUFFIXES:
        require(not SECRET_CONTENT.search(data), f'Potential credential or private key in {rel_path}')


def files(root):
    if not root.exists():
        return {}
    require(root.is_dir() and not root.is_symlink(), f'Invalid directory: {root}')
    result = {}
    for directory, folders, names in os.walk(root, onerror=raise_error):
        folders[:] = sorted(folders)
        for name in folders:
            require(name.lower() not in VCS_NAMES, f'VCS metadata not allowed: {name}')
            require(not name.startswith('.'), f'Hidden directory not allowed: {name}')
            item = Path(directory) / name
            safe(root, item.relative_to(root))
        for name in sorted(names):
            item = Path(directory) / name
            rel = item.relative_to(root)
            safe(root, rel)
            require(item.is_file(), f'Invalid file: {item}')
            data = item.read_bytes()
            rel_posix = rel.as_posix()
            validate_attachment(rel_posix, data)
            result[rel_posix] = data
    return result


def raise_error(error):
    raise error


def check_owner(records, change, package):
    if package != 'none':
        for key, other in records.items():
            if key != change:
                require((other.get('upstream') or {}).get('pbb_id') != package, f'Package already owned by {key}')


def snapshot(root, change, package, *, reserved=None):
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
            if path == prototypes and reserved and name.startswith(reserved + '/'):
                continue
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
        if file.name == 'README.md' and file.parent.parent == root / prototypes:
            require(file.with_name('index.html').is_file(), f'Missing index.html beside {file}')
            check_structural_specification(file.read_bytes())
            rel_readme = file.relative_to(root).as_posix()
            expected = detail.get('behavior') if detail.get('path') == rel_readme else None
            check_behavior(files(file.parent), expected, require_declaration=False)
    for file in managed:
        transform(file, file, managed)


def export(root, change, package, work):
    temp.input_folder(root, change, work, 'package')
    require(not work.exists(), 'Use a fresh destination')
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


def prepare(root, change, package, variant, behavior, authorization):
    require(behavior in ('static', 'scripted', 'functional'), 'Select prototype behavior')
    if behavior == 'functional':
        require(authorization and authorization.strip().lower() not in ('none', 'pending', 'unknown'),
                'Provide explicit functional approval reference')
    record = graph.compile_domain(root)[0].get(change)
    require(record and record.get('upstream'), 'Missing upstream change')
    up = record['upstream']
    active = up.get('pbb_id', 'none')
    if package is None:
        package = active
    require(package == active, f'Active PBB: {active}. Publish the requested PBB before reservation.')
    verify(root, change)
    operation = temp.create(root, change)
    try:
        target = reserve(root, change, package, operation, variant, behavior, authorization)
    except (ValueError, OSError):
        if [p.name for p in operation.iterdir()] == ['.owner']:
            temp.cancel(root, change, operation)
        raise
    pbb = root / locations(change, package)[0] / 'PBB.md'
    return dict(status='COMPLETED', work=str(operation), destination=str(target), package=package,
                candidate=str(operation / 'candidate.md'), behavior=behavior,
                readme=(target / 'README.md').relative_to(root).as_posix(),
                backlink=Path(os.path.relpath(pbb, target)).as_posix() if package != 'none' else None,
                next='finalize-prototype')


def check_structural_specification(data):
    text = data.decode('utf8')
    require(re.search(r'^## Structural Specification\s*\n\S', text, re.M), 'Missing structural specification')


def _has_dangerous_url(value, *, is_srcset=False):
    candidates = [item.strip().split()[0] for item in value.split(',') if item.strip()] if is_srcset else [value]
    for candidate in candidates:
        normalized = re.sub(r'[\x00-\x20]+', '', candidate).lower()
        if normalized.startswith(DANGEROUS_SCHEMES):
            return True
    return False


def _check_static_css(data):
    require(b'\x00' not in data, 'Static prototype CSS must use UTF-8 encoding')
    cleaned = CSS_COMMENTS.sub('', data.decode('utf-8'))
    require(not DANGEROUS_CSS.search(cleaned), 'Static prototype contains active CSS')


class _StaticHTMLValidator(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.in_style = False

    def _check_tag(self, tag, attrs, *, is_startend=False):
        local_tag = tag.lower().rsplit(':', 1)[-1]
        require(local_tag not in STATIC_FORBIDDEN_TAGS, f'Static prototype contains active element <{local_tag}>')
        if local_tag == 'style' and not is_startend:
            self.in_style = True
        for raw_name, raw_val in attrs:
            name = (raw_name or '').lower()
            local_name = name.rsplit(':', 1)[-1]
            val = raw_val or ''
            require(not local_name.startswith('on'), f'Static prototype contains event handler {name}')
            require(local_name != 'srcdoc', 'Static prototype contains embedded srcdoc')
            if name in URL_ATTRS or local_name in URL_ATTRS:
                require(not _has_dangerous_url(val, is_srcset=(local_name == 'srcset')),
                        f'Static prototype contains active URL in {name}')
            if local_name == 'style':
                require(not DANGEROUS_CSS.search(CSS_COMMENTS.sub('', val)),
                        'Static prototype contains active inline style')
            if local_tag == 'meta' and local_name == 'http-equiv' and val.strip().lower() == 'refresh':
                require(False, 'Static prototype contains meta refresh')
            if local_tag == 'link' and local_name == 'as' and val.strip().lower() == 'script':
                require(False, 'Static prototype preloads script')

    def handle_starttag(self, tag, attrs):
        self._check_tag(tag, attrs, is_startend=False)

    def handle_startendtag(self, tag, attrs):
        self._check_tag(tag, attrs, is_startend=True)

    def handle_endtag(self, tag):
        if tag.lower().rsplit(':', 1)[-1] == 'style':
            self.in_style = False

    def handle_data(self, data):
        if self.in_style:
            require(not DANGEROUS_CSS.search(CSS_COMMENTS.sub('', data)), 'Static prototype contains active CSS')

    def handle_pi(self, data):
        require('xml-stylesheet' not in data.lower(), 'Static prototype contains active processing instruction')


def _check_static_markup(data):
    require(b'\x00' not in data and not data.startswith((b'\xff\xfe', b'\xfe\xff')),
            'Static prototype markup must use UTF-8 encoding')
    text = data.decode('utf-8')
    parser = _StaticHTMLValidator()
    parser.feed(text)
    parser.close()


def check_behavior(source, expected=None, *, require_declaration=True):
    readme = source.get('README.md', b'').decode('utf8')
    declarations = [line.strip() for line in readme.splitlines() if line.lower().startswith('behavior:')]
    declared = None
    if declarations:
        require(len(declarations) == 1, 'Duplicate README Behavior declaration')
        level = declarations[0].split(':', 1)[1].strip()
        require(level in ('static', 'scripted', 'functional'), f'Invalid README Behavior: {level}')
        declared = level
    if require_declaration:
        require(expected is not None and declarations == [f'Behavior: {expected}'],
                f'Expected README line Behavior: {expected}')
    elif expected is not None and declared is not None:
        require(declared == expected, f'Behavior differs from change checkpoint: {declared} != {expected}')
    effective = expected or declared or 'static'
    if effective == 'static':
        for name, data in source.items():
            lower = name.lower()
            require(not lower.endswith(('.js', '.mjs', '.cjs', '.xhtml', '.xht', '.xml', '.svgz', '.shtml')),
                    'Static prototype contains script')
            if lower.endswith(('.html', '.htm', '.svg')):
                _check_static_markup(data)
            elif lower.endswith('.css'):
                _check_static_css(data)


def reserve(root, change, package, operation, variant, behavior=None, authorization=None):
    require(slug(variant), 'Invalid variant')
    operation = temp.owned(root, change, operation)
    require(package == 'none' or slug(package), 'Invalid package')
    target = safe(root, locations(change, package)[1] + '/' + variant)
    with graph.publication_lock(root):
        require(target.resolve() == target and not target.exists(), 'Variant already exists. Export for revision.')
        verify(root, change)
        record = graph.compile_domain(root)[0][change]
        require(record['upstream'].get('pbb_id', 'none') == package, 'Package identity mismatch')
        token = snapshot(root, change, package)
        with (operation / 'reservation.json').open('x', encoding='utf8') as stream:
            json.dump(dict(package=package, variant=variant, baseline=token, behavior=behavior, authorization=authorization), stream)
        target.mkdir(parents=True)
    return target


def register(root, change, package, candidate, token):
    operation = temp.input_folder(root, change, candidate, 'candidate.md')
    require(operation, 'Expected managed reservation')
    data = json.loads(safe(operation, 'reservation.json').read_text(encoding='utf8'))
    require(isinstance(data, dict) and data.get('package') == package and slug(data.get('variant')),
            'Invalid reservation')
    return publish(root, change, package, None, candidate, token, reservation=data)


def direct_output(root, change, package, reservation):
    variant = reservation['variant']
    require(snapshot(root, change, package, reserved=variant) == reservation.get('baseline'),
            'Business Design changed since reservation')
    backlog, prototypes = locations(change, package)
    folder = safe(root, f'{prototypes}/{variant}')
    readme = folder / 'README.md'
    source = files(folder)
    require(source.get('README.md') and source.get('index.html'), 'Missing README.md or index.html')
    if reservation.get('behavior'):
        check_behavior(source, reservation['behavior'])
    check_structural_specification(source['README.md'])
    text = source['README.md'].decode('utf8')
    output = {}
    if package != 'none':
        pbb = safe(root, backlog + '/PBB.md')
        def linked(document, body, target):
            for match in LINK.finditer(body):
                link = unquote(re.split('[?#]', match['target'])[0])
                if (document.parent / link).resolve() == target:
                    return True
            return False

        require(linked(readme, text, pbb), 'Missing prototype backlink to PBB.md')
        content = pbb.read_bytes()
        if not linked(pbb, content.decode('utf8'), readme):
            relative = Path(os.path.relpath(readme, pbb.parent)).as_posix()
            output[pbb] = content + f'\n- [{variant}]({relative})\n'.encode()
    return output, readme.relative_to(root).as_posix()


def publish(root, change, package, work, candidate, token, *, reservation=None):
    operation = temp.input_folder(root, change, candidate, 'candidate.md')
    if not reservation:
        require(temp.input_folder(root, change, work, 'package') == operation, 'Use the same operation')
        require(work.is_dir() and not root.is_relative_to(work), 'Invalid working package')
        require(not candidate.resolve().is_relative_to(work), 'Keep the candidate outside the package')
    with graph.publication_lock(root):
        current = snapshot(root, change, package)
        record = graph.compile_domain(root)[0][change]
        previous = record.get('upstream') or {}
        change_path = safe(root, record['path'])
        stamped_change = graph.stamp_history(
            change_path.read_text(encoding='utf8'), candidate.read_bytes().decode('utf8')
        ).encode('utf8')
        from initiative_memory import check_acceptance, read_pointer, preserve_active_phase
        draft = stamped_change.decode('utf8').replace('\r\n', '\n')
        require(read_pointer(draft) ==
                (record.get('initiative_head'), record.get('initiative_revision')),
                'Preserve the initiative pointer in the change candidate')
        proposed = graph.read_record(root, change_path, content=draft).get('upstream') or {}
        proposed_detail = proposed.get('prototype_detail') or {}
        _, prototypes = locations(change, package)
        if reservation:
            require(current == token, 'Prototype changed after inspection')
            output, locator = direct_output(root, change, package, reservation)
            direct_files = files(safe(root, prototypes))
            source, mapping = {}, {}
            if reservation.get('behavior'):
                require(proposed_detail.get('behavior') == reservation['behavior'], 'Behavior differs from reservation')
            else:
                variant_dir = safe(root, f"{prototypes}/{reservation['variant']}")
                check_behavior(files(variant_dir), proposed_detail.get('behavior'), require_declaration=False)
        else:
            source = files(work)
            if package != 'none':
                require('PBB.md' in source, 'Missing PBB.md')
            variants = {}
            for name, data in source.items():
                if name.startswith('ui-prototype/'):
                    parts = name.split('/', 2)
                    require(len(parts) == 3 and slug(parts[1]), f'Invalid variant: {name}')
                    variants.setdefault(parts[1], {})[parts[2]] = data
            for variant_slug, variant_files in variants.items():
                folder = f'ui-prototype/{variant_slug}'
                for required in ('README.md', 'index.html'):
                    require(required in variant_files, f'Missing {folder}/{required}')
                check_structural_specification(variant_files['README.md'])
                rel_readme = f'{prototypes}/{variant_slug}/README.md'
                expected = proposed_detail.get('behavior') if proposed_detail.get('path') == rel_readme else None
                check_behavior(variant_files, expected, require_declaration=False)
            mapping = package_map(root, change, package, work, source)
            output = {target: transform(path, target, mapping) for path, target in mapping.items()}
        output[change_path] = stamped_change
        for target, data in output.items():
            if target.suffix.lower() == '.md':
                require(b'.temp/' not in data.replace(b'\\', b'/'), 'Temporary reference in published document')
                require(b'docs/pbb/' not in data.replace(b'\\', b'/'), f'Working package reference in {target}')
        original = {path: graph.index_bytes(path) for path in output}
        if current != token:
            require(original == output, 'Business Design changed')
            verify(root, change)
            graph.publish_indexes(root)
            return current
        if reservation:
            require(proposed_detail.get('path') == locator and proposed_detail.get('review_status') == 'pending_review',
                    'Expected reserved prototype pending review')
        if operation and (reservation or proposed.get('current_phase') == 'prototyping'):
            preserve_active_phase(previous, proposed)
        check_acceptance(previous.get('phases', {}), proposed.get('phases', {}))
        if package != 'none' and previous.get('pbb_id') == package:
            backlog = locations(change, package)[0]
            if read_backlog(previous, package, backlog) != backlog:
                require(not files(safe(root, backlog)), 'Migration destination already exists')
        if package != 'none' and previous.get('pbb_id') != package:
            require(not files(safe(root, locations(change, package)[0])), 'Package destination already exists')
        require((reservation or files(work) == source) and snapshot(root, change, package) == token, 'Inputs changed')
        before = {}
        try:
            for path, data in output.items():
                old = original[path]
                if old == data:
                    continue

                def unchanged():
                    require(graph.index_bytes(path) == old, f'Concurrent edit: {path}')

                graph.atomic_write(path, data, unchanged, root=root)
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
            if reservation:
                require(files(safe(root, locations(change, package)[1])) == direct_files, 'Prototype changed')
            graph.publish_indexes(root)
        except (OSError, ValueError, KeyboardInterrupt):
            for path, old in reversed(list(before.items())):
                require(graph.index_bytes(path) == output[path], f'Concurrent edit during recovery: {path}')
                if old is None:
                    path.unlink()
                else:
                    graph.atomic_write(path, old, lambda: None, root=root)
            graph.publish_indexes(root)
            raise
        return snapshot(root, change, package)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('operation', choices=['snapshot', 'export', 'publish', 'verify', 'reserve', 'register', 'prepare-prototype', 'finalize-prototype'])
    parser.add_argument('root', type=Path)
    parser.add_argument('change')
    parser.add_argument('package', nargs='?')
    parser.add_argument('--behavior')
    parser.add_argument('--authorization')
    parser.add_argument('--variant')
    parser.add_argument('--work', type=Path)
    parser.add_argument('--candidate', type=Path)
    parser.add_argument('--expect')
    args = parser.parse_args()
    common = (args.root.resolve(), args.change, args.package)
    try:
        if args.operation == 'prepare-prototype':
            print(json.dumps(prepare(*common, args.variant, args.behavior, args.authorization)))
            return 0
        if args.operation == 'finalize-prototype':
            require(args.work, 'Supply --work from prepare-prototype')
            folder = temp.owned(common[0], args.change, args.work)
            reservation = json.loads(safe(folder, 'reservation.json').read_text(encoding='utf8'))
            require(isinstance(reservation, dict) and reservation.get('behavior'), 'Missing prepared behavior')
            require(args.package in (None, reservation.get('package')), 'Reserved package differs')
            common = (*common[:2], reservation['package'])
            args.candidate = folder / 'candidate.md'
            args.expect = snapshot(*common)
            args.operation = 'register'
        require(common[2], 'Supply package or none')
        captured = None
        if args.operation == 'reserve':
            require(args.work and args.variant, 'Need --work and --variant')
            target = reserve(*common, args.work, args.variant)
            print(json.dumps(dict(status='COMPLETED', destination=str(target))))
            return 0
        if args.operation in {'export', 'publish'}:
            require(args.work is not None, 'Missing --work')
            work = args.work.absolute()
        manifest = []
        if args.operation == 'export':
            token = export(*common, work)
        elif args.operation in ('publish', 'register'):
            require(args.candidate and args.expect, 'Missing --candidate or --expect')
            operation = temp.input_folder(common[0], args.change, args.candidate, 'candidate.md')
            if args.operation == 'register':
                require(operation, 'Missing managed operation')
                captured = temp.capture(*common[:2], [args.candidate, operation / 'reservation.json'])
                token = register(*common, args.candidate, args.expect)
            else:
                if operation:
                    captured = temp.capture(*common[:2], [args.candidate, work])
                token = publish(*common, work, args.candidate, args.expect)
            backlog, prototypes = locations(common[1], common[2])
            if common[2] != 'none':
                manifest.extend(f'{backlog}/{n}' for n in sorted(files(safe(common[0], backlog))))
            manifest.extend(f'{prototypes}/{n}' for n in sorted(files(safe(common[0], prototypes))))
        else:
            if args.operation == 'verify':
                verify(common[0], args.change)
                up = graph.compile_domain(common[0])[0][args.change].get('upstream') or {}
                require(up.get('pbb_id', 'none') == args.package, 'Package identity mismatch')
            token = snapshot(*common)
        response = {'status': 'COMPLETED', 'fingerprint': token, **temp.finish(*common[:2], captured)}
        if args.operation in ('publish', 'register'):
            response['files'] = manifest
        print(json.dumps(response))
    except (ValueError, OSError) as error:
        print(json.dumps({'status': 'BLOCKED', 'reason': str(error)}))
        return 2
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
