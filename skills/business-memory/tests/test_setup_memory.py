import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


SCRIPTS = Path(__file__).resolve().parents[1] / 'scripts'


class SetupTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name) / 'memory'
        self.overview = self.root / '00-project-status/overview.md'

    def invoke(self, script='setup_memory', *args, code=0):
        result = subprocess.run([sys.executable, SCRIPTS / (script + '.py'), self.root, *args],
                                capture_output=True, text=True)
        self.assertEqual(result.returncode, code, result.stderr + result.stdout)
        return json.loads(result.stdout)

    def test_incomplete_installation_blocks_before_creating_root(self):
        scripts = self.root.parent / 'skills/business-memory/scripts'
        shutil.copytree(SCRIPTS, scripts, ignore=shutil.ignore_patterns('__pycache__'))
        for missing in ('local-memory', 'workspace_temp'):
            with self.subTest(missing=missing):
                if missing == 'workspace_temp':
                    (scripts / 'workspace_temp.py').unlink()
                result = self.invoke(str(scripts / 'setup_memory'), code=2)
                self.assertEqual(result['status'], 'BLOCKED')
                self.assertEqual(result['stage'], 'dependencies')
                self.assertIn(missing, result['reason'])
                self.assertFalse(self.root.exists())

    def test_empty_then_repeat(self):
        self.assertEqual(len(self.invoke()['created']), 4)
        self.assertIn('/.temp/', (self.root / '.gitignore').read_text().splitlines())
        self.invoke('memory_graph', '--check')
        self.invoke('local_memory', '--check')
        files = {p: p.stat().st_mtime_ns for p in self.root.rglob('*') if p.is_file()}
        self.assertEqual(self.invoke()['created'], [])
        self.assertEqual(files, {p: p.stat().st_mtime_ns for p in files})

    def test_partial_preserves_user_data(self):
        self.root.mkdir()
        for name in ('README.md', '.local-memory.toml'):
            (self.root / name).write_bytes(b'# Custom\r\n')
        self.assertEqual(len(self.invoke()['created']), 3)
        for name in ('README.md', '.local-memory.toml'):
            self.assertEqual((self.root / name).read_bytes(), b'# Custom\r\n')

    def test_invalid_existing_overview_stops_before_cache(self):
        self.overview.parent.mkdir(parents=True)
        self.overview.write_bytes(b'# Overview\nExisting text')
        result = self.invoke(code=2)
        self.assertIn('overview.md', result['reason'])
        self.assertEqual(self.overview.read_bytes(), b'# Overview\nExisting text')
        self.assertFalse((self.root / '.local-memory.toml').exists())

    def test_cache_failure_keeps_verified_orientation(self):
        self.root.mkdir()
        cache = self.root / '.local-memory.toml'
        cache.write_bytes(b'[invalid')
        self.assertEqual(self.invoke(code=2)['stage'], 'cache')
        self.invoke('memory_graph', '--check')
        self.assertEqual(cache.read_bytes(), b'[invalid')
