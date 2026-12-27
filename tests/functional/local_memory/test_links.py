import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from helpers.paths import skill_script

SCRIPT = skill_script('local-memory', 'local_memory.py')


class LinkTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        root = Path(temporary.name)
        self.business = root / 'business'
        self.project = root / 'web'
        self.project.mkdir()
        (self.business / '00-project-status').mkdir(parents=True)
        (self.business / '.digest.md').touch()
        (self.business / '00-project-status/overview.md').touch()

    def run_command(self, *args):
        result = subprocess.run([sys.executable, '-B', SCRIPT, *args], capture_output=True, text=True)
        self.assertTrue(result.stdout, result.stderr)
        return result.returncode, json.loads(result.stdout)

    def link(self, *options):
        return self.run_command('link', self.project, '--business-root', self.business,
                                '--project-id', 'project:web', *options)

    def test_resolve_missing_is_read_only(self):
        self.assertEqual(self.run_command('resolve', self.project)[1]['status'], 'MISSING')
        self.assertEqual(list(self.project.iterdir()), [])

    def test_round_trip_and_idempotence(self):
        self.assertEqual(self.link()[0], 0)
        self.assertEqual(Path(self.run_command('resolve', self.project)[1]['businessRoot']), self.business)
        self.assertEqual(Path(self.run_command('check', self.project)[1]['projects']['project:web']), self.project)
        self.assertEqual(self.link()[1]['changedFiles'], [])

    def test_conflict_requires_explicit_replacement(self):
        self.assertEqual(self.link()[0], 0)
        old_project = self.project
        self.project = self.project.with_name('moved')
        self.project.mkdir()
        self.assertEqual(self.link()[0], 2)
        self.assertEqual(list(self.project.iterdir()), [])
        self.assertEqual(self.link('--replace')[0], 0)
        self.assertEqual(self.run_command('check', self.project)[0], 0)
        self.assertEqual(self.run_command('check', old_project)[0], 2)

    def test_setup_does_not_write_when_nested_in_business(self):
        self.project = self.business / 'web'
        self.project.mkdir()
        self.assertEqual(self.link()[0], 2)
        self.assertEqual(list(self.project.iterdir()), [])

    def test_recovers_partially_saved_link(self):
        self.assertEqual(self.link()[0], 0)
        (self.project / '.local-memory.toml').unlink()
        self.assertEqual(self.link()[0], 0)
        self.assertEqual(self.run_command('check', self.project)[0], 0)

    def test_relinks_after_business_memory_moves(self):
        self.assertEqual(self.link()[0], 0)
        moved = self.business.with_name('moved-business')
        self.business.rename(moved)
        self.business = moved
        self.assertEqual(self.run_command('check', self.project)[0], 2)
        self.assertEqual(self.link()[0], 2)
        self.assertEqual(self.link('--replace')[0], 0)
        self.assertEqual(self.run_command('check', self.project)[0], 0)

    def test_link_keeps_existing_profile_and_legacy_mapping(self):
        self.assertEqual(self.run_command('setup', self.business)[0], 0)
        cache = self.business / '.local-memory.toml'
        original = '[actor]\nrole = "product-owner"\n\n[projects]\npayments = "../payments"\n'
        cache.write_text(original, encoding='utf-8')
        self.assertEqual(self.link()[0], 0)
        self.assertTrue(cache.read_text(encoding='utf-8').startswith(original))

    def test_workspace_entry_root_owns_business_mapping_and_project_links(self):
        workspace = self.business.parent / 'workspace'
        business = workspace / 'memory'
        project = workspace / 'web'
        business.mkdir(parents=True)
        project.mkdir()
        (business / '.digest.md').touch()
        (business / '00-project-status').mkdir()
        (business / '00-project-status/overview.md').touch()

        self.assertEqual(self.run_command('setup', workspace, '--business-root', business)[0], 0)
        config = (workspace / '.local-memory.toml').read_text(encoding='utf-8')
        self.assertIn('[business-memory]\npath = "memory"', config)
        self.assertFalse((business / '.local-memory.toml').exists())

        code, payload = self.run_command('link', project, '--business-root', business,
                                         '--entry-root', workspace, '--project-id', 'project:web')
        self.assertEqual(code, 0, payload)
        self.assertFalse((business / '.local-memory.toml').exists())
        self.assertIn('[projects."project:web"]\npath = "web"',
                      (workspace / '.local-memory.toml').read_text(encoding='utf-8'))
        self.assertIn('[business_memory]\npath = "../memory"',
                      (project / '.local-memory.toml').read_text(encoding='utf-8'))
        self.assertEqual(Path(self.run_command('check', workspace)[1]['businessRoot']), business)
        self.assertEqual(Path(self.run_command('check', project)[1]['projects']['project:web']), project)
        self.assertEqual(Path(self.run_command('check', business)[1]['projects']['project:web']), project)

    def test_workspace_root_can_be_linked_to_its_direct_child_memory(self):
        workspace = self.business.parent / 'checkout-service'
        business = workspace / 'memory'
        business.mkdir(parents=True)
        (business / '.digest.md').touch()
        (business / '00-project-status').mkdir()
        (business / '00-project-status/overview.md').touch()

        self.assertEqual(self.run_command('setup', workspace, '--business-root', business)[0], 0)
        code, payload = self.run_command('link', workspace, '--business-root', business,
                                         '--entry-root', workspace,
                                         '--project-id', 'project:checkout-service')
        self.assertEqual(code, 0, payload)
        self.assertEqual(payload['projectId'], 'project:checkout-service')
        self.assertEqual(Path(payload['projects']['project:checkout-service']), workspace)
        self.assertFalse((business / '.local-memory.toml').exists())

        code, checked = self.run_command('check', workspace)
        self.assertEqual(code, 0, checked)
        self.assertEqual(checked['projectId'], 'project:checkout-service')
        self.assertEqual(Path(self.run_command('check', business)[1]['projects']['project:checkout-service']), workspace)
        self.assertEqual(self.run_command('link', workspace, '--business-root', business,
                                          '--entry-root', workspace,
                                          '--project-id', 'project:checkout-service')[1]['changedFiles'], [])

    def test_discovers_backend_from_frontend_in_separate_git_checkouts(self):
        backend = self.project.with_name('api')
        backend.mkdir()
        for repo in (self.business, self.project, backend):
            subprocess.run(['git', '-C', repo, 'init', '--quiet'], check=True, capture_output=True)

        self.assertEqual(self.link()[0], 0)
        self.assertEqual(self.run_command('link', backend, '--business-root', self.business,
                                          '--project-id', 'project:api')[0], 0)
        for entry in (self.project, backend):
            code, payload = self.run_command('check', entry)
            self.assertEqual(code, 0, payload)
            self.assertEqual(Path(payload['projects']['project:web']), self.project)
            self.assertEqual(Path(payload['projects']['project:api']), backend)
            self.assertEqual(payload['changedFiles'], [])
        for repo in (self.business, self.project, backend):
            subprocess.run(['git', '-C', repo, 'check-ignore', '--quiet', '.local-memory.toml'],
                           check=True, capture_output=True)
