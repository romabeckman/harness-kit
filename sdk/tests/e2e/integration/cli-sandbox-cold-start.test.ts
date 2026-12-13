import { afterEach, describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import spawn from 'cross-spawn'
import { SandboxEnvironment } from '../helpers/SandboxEnvironment'

// A process-level Docker double: no image pulls, model calls, or real credentials.
const dockerDouble = String.raw`#!/usr/bin/env node
const fs = require('fs');
function main() {
const args = process.argv.slice(2);
const dir = process.env.HRNS_DOCKER_FIXTURE;
const log = record => fs.appendFileSync(dir + '/commands.jsonl', JSON.stringify(record) + '\n');
const identity = 'sha256:' + '9'.repeat(64);
const base = 'node:22-bookworm-slim';
log({ args: args.map(a => a.startsWith('OPENAI_API_KEY=') ? 'OPENAI_API_KEY=[redacted]' : a) });
if (args[0] === 'image' && args[1] === 'inspect') {
  const image = args[args.length - 1];
  if (image === base) {
    if (!fs.existsSync(dir + '/pulled')) process.exit(1);
    console.log(identity); process.exit(0);
  }
  if (args.includes('{{json .Config.Labels}}')) {
    if (!fs.existsSync(dir + '/labels.json')) process.exit(1);
    console.log(fs.readFileSync(dir + '/labels.json', 'utf8')); process.exit(0);
  }
  console.log('[]'); process.exit(0);
}
if (args[0] === 'pull') { fs.writeFileSync(dir + '/pulled', 'yes'); process.exit(0); }
if (args[0] === 'build') {
  let data = ''; process.stdin.setEncoding('utf8'); process.stdin.on('data', chunk => data += chunk);
  process.stdin.on('end', () => {
    const labels = {};
    for (const match of data.matchAll(/^LABEL (org\.harness-kit\.[^=]+)=(.+)$/gm)) labels[match[1]] = JSON.parse(match[2]);
    fs.writeFileSync(dir + '/labels.json', JSON.stringify(labels));
    fs.writeFileSync(dir + '/Dockerfile', data);
  }); return;
}
if (args[0] === 'run' && args.includes('-d')) { console.error('fixture stops before agent execution'); process.exit(1); }
if (args[0] === 'run' && args.includes('--entrypoint')) {
  const entry = args[args.indexOf('--entrypoint') + 1];
  if (entry === 'node') { console.log('v22.0.0'); process.exit(0); }
  const script = args[args.indexOf('-c') + 1] || '';
  if (script.includes('HARNESS_COMPONENTS_OK')) { console.log('MISSING:runner:codex'); process.exit(42); }
  if (script.includes('HARNESS_CONTENTS_OK')) { console.log('HARNESS_CONTENTS_OK'); process.exit(0); }
  console.log('/usr/local/bin/codex'); process.exit(0);
}
console.log('fixture');
}
main();
`

describe('sandbox cold start through compiled CLI', () => {
  let environment: SandboxEnvironment | undefined
  afterEach(async () => { await environment?.cleanup(); environment = undefined })

  it('prepares the default image once and reuses it on the next run', async () => {
    environment = new SandboxEnvironment({ prefix: 'hrns-cold-start-', tempParentDir: os.tmpdir() })
    const root = await environment.create()
    environment.writeProjectFile('package.json', JSON.stringify({ engines: { node: '22' }, packageManager: 'npm@10.8.0' }))
    environment.writeProjectFile('.nvmrc', '22\n')
    const bin = path.join(root, 'fixture-bin')
    fs.mkdirSync(bin)
    const script = path.join(bin, 'docker.js')
    fs.writeFileSync(script, dockerDouble)
    if (process.platform === 'win32') fs.writeFileSync(path.join(bin, 'docker.cmd'), '@"' + process.execPath + '" "' + script + '" %*\r\n')
    else { fs.writeFileSync(path.join(bin, 'docker'), dockerDouble, { mode: 0o755 }) }
    const env = {
      PATH: `${bin}${path.delimiter}${process.env.PATH ?? ''}`,
      HRNS_DOCKER_FIXTURE: bin,
      OPENAI_API_KEY: 'synthetic-fixture-only',
    }
    const args = ['--scope', 'Cold start fixture', '--mode', 'quick', '--skip-deploy', '--sandbox', '--agent', 'codex-cli', '--model', 'gpt-6-luna', '--effort', 'medium', '--sandbox-delivery', 'patch', '--sandbox-auth-env', 'OPENAI_API_KEY']
    const commands = (): string[][] => fs.readFileSync(path.join(bin, 'commands.jsonl'), 'utf8').trim().split('\n').map(line => JSON.parse(line).args as string[])
    const run = async () => {
      const childEnv: NodeJS.ProcessEnv = { ...process.env, ...env, NODE_ENV: 'test' }
      delete childEnv.HARNESS_SANDBOX_IMAGE
      delete childEnv.HARNESS_SANDBOX_COMPONENT_SOURCE_IMAGE
      return await new Promise<{ stdout: string; stderr: string }>((resolve, reject) => {
        const child = spawn(process.execPath, [path.resolve('dist/cli/run.js'), 'run', ...args], { cwd: root, env: childEnv })
        let stdout = ''
        let stderr = ''
        child.stdout?.on('data', data => { stdout += data.toString() })
        child.stderr?.on('data', data => { stderr += data.toString() })
        child.on('error', reject)
        child.on('close', () => resolve({ stdout, stderr }))
        child.stdin?.end('\n'.repeat(15))
      })
    }
    const first = await run()
    expect(first.stderr + first.stdout).toContain('fixture stops before agent execution')
    const firstCommands = commands()
    expect(firstCommands.filter(command => command[0] === 'pull')).toEqual([['pull', 'node:22-bookworm-slim']])
    expect(firstCommands.filter(command => command[0] === 'build')).toHaveLength(1)
    expect(fs.readFileSync(path.join(bin, 'Dockerfile'), 'utf8')).toContain('@openai/codex')
    const cache = environment.readSandboxConfiguration()
    expect(cache).not.toBeNull()
    expect(cache).not.toContain('synthetic-fixture-only')
    const second = await run()
    expect(second.stderr + second.stdout).toContain('fixture stops before agent execution')
    expect(commands().filter(command => command[0] === 'pull')).toHaveLength(1)
    expect(commands().filter(command => command[0] === 'build')).toHaveLength(1)
  }, 60_000)
})

