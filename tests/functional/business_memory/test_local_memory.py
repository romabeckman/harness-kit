import json
import subprocess
import sys
import tempfile
import tomllib
import unittest
from pathlib import Path

from helpers.paths import skill_script


SCRIPT = skill_script('business-memory', 'local_memory.py')


class LocalMemoryTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.cache = self.root / '.local-memory.toml'
        self.ignore = self.root / '.gitignore'

    def initialize(self, *options):
        result = subprocess.run(
            [sys.executable, '-B', str(SCRIPT), str(self.root), *options], capture_output=True, text=True
        )
        return result, json.loads(result.stdout)

    def test_check_is_read_only_and_requires_protection(self):
        self.cache.write_bytes(b'[actor]\nprompt_disabled = true\n')
        self.assertEqual(self.initialize('--check')[0].returncode, 2)
        self.assertFalse(self.ignore.exists())
        self.initialize()
        self.assertEqual(self.initialize('--check')[1]['cache'], 'existing')

    def test_invalid_preferences_are_preserved_and_never_echoed(self):
        for data in ('[broken', 'actor = 1', '[actor]\nrole = "private-value"',
                     '[actor]\nrole = []', '[actor]\nprompt_disabled = "false"'):
            with self.subTest(data=data):
                self.cache.write_text(data, encoding='utf-8')
                result, payload = self.initialize()
                self.assertEqual(result.returncode, 2)
                self.assertEqual(payload['status'], 'BLOCKED')
                self.assertNotIn('private-value', result.stdout)
                self.assertFalse(self.ignore.exists())
                self.assertEqual(self.cache.read_text(encoding='utf-8'), data)

    def test_initializes_anonymous_cache_and_is_safe_to_retry(self):
        self.ignore.write_bytes(b'build/\r\n!/.local-memory.toml')

        result, payload = self.initialize()
        self.assertEqual(result.returncode, 0)
        self.assertEqual(payload, {'status': 'COMPLETED', 'cache': 'created'})
        self.assertEqual(tomllib.loads(self.cache.read_text(encoding='utf-8')), {})
        original = self.cache.read_bytes()
        ignored = self.ignore.read_bytes()
        self.assertEqual(ignored, b'build/\r\n!/.local-memory.toml\r\n/.local-memory.toml\r\n')

        _, payload = self.initialize()
        self.assertEqual(payload, {'status': 'COMPLETED', 'cache': 'existing'})
        self.assertEqual(self.cache.read_bytes(), original)
        self.assertEqual(self.ignore.read_bytes(), ignored)

    def test_existing_cache_preserves_profile_and_project_mappings(self):
        original = b'[actor]\nrole = "product-owner"\n\n[projects]\npayments = "../payments"\n'
        self.cache.write_bytes(original)

        _, payload = self.initialize()
        self.assertEqual(payload, {'status': 'COMPLETED', 'cache': 'existing'})
        self.assertEqual(self.cache.read_bytes(), original)

    def test_does_not_create_a_cache_without_a_writable_ignore_file(self):
        self.ignore.mkdir()

        result, payload = self.initialize()
        self.assertEqual(result.returncode, 2)
        self.assertEqual(payload['status'], 'BLOCKED')
        self.assertFalse(self.cache.exists())

    def test_git_ignores_initialized_cache_and_blocks_a_tracked_cache(self):
        subprocess.run(['git', 'init', '--quiet', self.root], check=True, capture_output=True)
        result, _ = self.initialize()
        self.assertEqual(result.returncode, 0)
        subprocess.run(
            ['git', '-C', self.root, 'check-ignore', '--quiet', self.cache.name], check=True
        )

        subprocess.run(['git', '-C', self.root, 'add', '--force', self.cache.name], check=True)
        previous = self.cache.read_bytes()
        result, payload = self.initialize()
        self.assertEqual(result.returncode, 2)
        self.assertIn('tracked in Git', payload['reason'])
        self.assertEqual(self.cache.read_bytes(), previous)
