/* global process */
const fs = require('node:fs')
const path = require('node:path')

const root = process.cwd()
const dist = path.join(root, 'dist')

fs.cpSync(
  path.join(root, 'src', 'downstream', 'orchestrator', 'prompts'),
  path.join(dist, 'downstream', 'orchestrator', 'prompts'),
  { recursive: true }
)

const cliEntry = path.join(dist, 'cli', 'run.js')
fs.mkdirSync(path.dirname(cliEntry), { recursive: true })
fs.writeFileSync(cliEntry, '#!/usr/bin/env node\nrequire("../frontend/cli/run.js")\n', { mode: 0o755 })
fs.chmodSync(cliEntry, 0o755)

const serverEntry = path.join(dist, 'server', 'index.js')
fs.mkdirSync(path.dirname(serverEntry), { recursive: true })
fs.writeFileSync(serverEntry, [
  "'use strict'",
  "const api = require('../downstream/server/index.js')",
  'if (require.main === module) {',
  "  require('../downstream/server/startup.js').startServerFromEnvironment()",
  '}',
  'module.exports = api',
  '',
].join('\n'), 'utf8')
