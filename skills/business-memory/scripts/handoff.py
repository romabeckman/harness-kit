"""Read-only handoff checks against the selected local artifact revision."""
import argparse
import json
from pathlib import Path
import re
import sys

from memory_graph import _validate_artifact_locator, markdown_structure, read_record, require

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'pbb-design/scripts'))
from pbb_package import check_entry, links


def attachment(root, path):
    resolved = (root / path).resolve()
    require(resolved.is_relative_to(root) and resolved.is_file() and resolved.stat().st_size,
            f'Missing or unsafe attachment: {path}')
    return resolved


def verify_prototype(root, upstream, sections, entry=None, text=None):
    path = upstream.get('prototype_detail', {}).get('path')
    if not path:
        return
    readme = attachment(root, path)
    attachment(root, Path(path).with_name('index.html'))
    if entry and entry.is_relative_to(root):
        prototype_root = root / '03-product/design/prototypes'
        references = [target for target in links(root, entry, text)
                      if target.is_relative_to(prototype_root)]
        if references:
            require(readme in references, f'PBB links omit the active prototype: {path}')
        list(links(root, readme))
    for name in ('TRACEABILITY', 'EVIDENCE'):
        for line in sections.get(name, []):
            for ref in re.findall(r'03-product/design/prototypes/[^\s`#)]+?/README\.md', line):
                require(ref == path or 'Prototype:' not in line,
                        f'{name}: active Prototype must reference {path}')
                attachment(root, ref)


def verify_interview(sections):
    next_action = ' '.join(sections.get('NEXT ACTION', [])).strip()
    for row in sections.get('INTERVIEW', []):
        cells = [value.strip() for value in row.strip().strip('|').split('|', 3)]
        if len(cells) == 4 and cells[2] == 'answered' and re.fullmatch(r'Q\d+', cells[0]):
            require(not re.match(rf'^{cells[0]}\b', next_action),
                    f'NEXT ACTION still requests answered question {cells[0]}')


def verify_selection(upstream, records):
    items = {f"pbb:{upstream['pbb_id']}:{key}": fields['Refinement state']
             for key, fields in records.items() if key.startswith('PBI')}
    selected = upstream.get('selected_pbis')
    if selected == 'all':
        selected = sorted(items)
    require(selected, 'Missing Selected PBIs')
    deferred = set(upstream.get('deferred_pbis', []))
    invalid = [key for key in selected if key in deferred or items.get(key) != 'ready_for_refinement']
    require(not invalid, 'Missing, deferred or unready PBIs: ' + ', '.join(invalid))
    return selected


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('root', type=Path)
    parser.add_argument('change', type=Path)
    parser.add_argument('--artifact-root', type=Path)
    args = parser.parse_args()
    try:
        root = args.root.resolve()
        path = attachment(root, args.change)
        content = path.read_text(encoding='utf8')
        record = read_record(root, path, content=content)
        require(record and record.get('upstream'), 'Expected a change with an upstream checkpoint')
        upstream = record['upstream']
        _, sections = markdown_structure(content)
        verify_interview(sections)
        entry = text = None
        selected = []
        if upstream.get('handoff_target') == 'run-downstream':
            locator = _validate_artifact_locator(upstream['artifact'], upstream['artifact_availability'] == 'shared')
            entry = attachment((args.artifact_root or root).resolve(), locator)
            text = entry.read_text(encoding='utf8')
        verify_prototype(root, upstream, sections, entry, text)
        if entry:
            selected = verify_selection(upstream, check_entry(text, False))
        print(json.dumps({'status': 'COMPLETED', 'selected_pbis': selected}))
        return 0
    except (ValueError, OSError, KeyError, RuntimeError) as error:
        print(json.dumps({'status': 'BLOCKED', 'reason': str(error)}))
        return 2


if __name__ == '__main__':
    raise SystemExit(main())
