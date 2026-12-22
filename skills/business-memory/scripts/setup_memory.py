#!/usr/bin/env python3
"""Provision missing orientation at an authorized business root."""
import argparse
import json
import subprocess
from pathlib import Path


ORIENTATION = {
    'AGENTS.md': """# Business memory

Read .digest.md first. Use .graph.json to locate the relevant scope and its records.
Keep each fact in its canonical record. Cite evidence and distinguish proposals from decisions.
Write only authorized changes. Regenerate indexes with business-memory after editing records.
""",
    'README.md': """# Business memory

Start with [project status](00-project-status/overview.md) for current domain coverage.

- 00-project-status tracks initiatives and progress.
- 01-business owns strategy, vocabulary and rules.
- 02-processes describes workflows.
- 03-product defines product behavior and design.
- 04-architecture records technical decisions and contracts.
- 05-knowledge captures reusable lessons.
""",
    '.digest.md': """# Business memory

Read the entry root's .local-memory.toml for local preferences when its [business-memory].path points here.
Start at 00-project-status/overview.md for status.
Use .graph.json to select a scope graph and follow project links when relevant.
""",
    '00-project-status/overview.md': """# Project status

```memory
{"id":"status:overview","type":"status","scopes":[]}
```

Use the root index to locate initiative records and their verified checkpoints.
""",
}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('root', type=Path)
    parser.add_argument('--entry-root', type=Path, required=True,
                        help='Existing workspace directory that contains the Business Memory root.')
    args = parser.parse_args()
    result = {'created': [], 'indexes': [], 'stage': 'dependencies'}
    try:
        from memory_graph import publication_lock, publish_indexes, reconcile, require, safe
        from workspace_temp import protect
        from local_memory import configure_business_memory, initialize

        result['stage'] = 'orientation'
        root = args.root.resolve()
        entry_root = args.entry_root.resolve(strict=True)
        require(entry_root.is_dir(), 'The entry root must be an existing directory.')
        require(root.parent == entry_root,
                'Business Memory must be a direct child of the entry root.')
        root.mkdir(exist_ok=True)
        with publication_lock(root):
            paths = {name: safe(root, name) for name in ORIENTATION}
            for path in paths.values():
                require(not path.exists() or path.is_file(), f'Expected a file: {path}')
            for name, path in paths.items():
                if path.exists():
                    continue
                path.parent.mkdir(exist_ok=True)
                with path.open('x', encoding='utf-8', newline='\n') as stream:
                    stream.write(ORIENTATION[name])
                result['created'].append(name)
            result['stage'] = 'indexes'
            result['indexes'], _ = publish_indexes(root)
            missing, obsolete = reconcile(root)
            require(not missing and not obsolete, f'Index check failed: {missing=}, {obsolete=}')
            protect(root)
        result['stage'] = 'cache'
        cache_changes = []
        result['cacheRoot'] = str(entry_root)
        result['cacheFiles'] = cache_changes
        result['cache'] = initialize(entry_root, changed=cache_changes)
        result['businessMemoryPath'] = configure_business_memory(entry_root, root, cache_changes)
        initialize(entry_root, check=True)
        result['cacheFiles'] = list(dict.fromkeys(cache_changes))
    except (ImportError, OSError, ValueError, subprocess.CalledProcessError) as error:
        print(json.dumps(dict(result, status='BLOCKED', reason=str(error))))
        return 2
    print(json.dumps(dict(result, status='COMPLETED')))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
