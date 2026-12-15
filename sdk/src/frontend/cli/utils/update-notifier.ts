import { get } from 'node:https'
import type { ClientRequest } from 'node:http'

const PACKAGE_URL = 'https://raw.githubusercontent.com/romabeckman/harness-kit/main/sdk/package.json'

// Only stable releases are advertised; never suggest downgrading a local build.
function isNewer(remote: unknown, current: string): remote is string {
  const stable = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/
  if (typeof remote !== 'string' || !stable.test(remote) || !stable.test(current)) return false
  const next = remote.split('.').map(BigInt)
  const installed = current.split('.').map(BigInt)
  for (let i = 0; i < 3; i++) {
    if (next[i] !== installed[i]) return next[i] > installed[i]
  }
  return false
}

/** Return a notice when a newer stable release is found, otherwise remain silent. */
export function checkForUpdates(currentVersion: string): Promise<string | undefined> {
  return new Promise(resolve => {
    let request: ClientRequest | undefined
    let finished = false
    let deadline: NodeJS.Timeout | undefined
    const finish = (notice?: string) => {
      if (finished) return
      finished = true
      clearTimeout(deadline)
      request?.destroy()
      resolve(notice)
    }

    try {
      // Absolute deadline also bounds DNS, TLS, and a response that trickles forever.
      deadline = setTimeout(() => finish(), 1500)
      request = get(PACKAGE_URL, response => {
        response.on('error', () => finish())
        response.on('aborted', () => finish())
        if (finished || response.statusCode !== 200) {
          response.destroy()
          finish()
          return
        }
        response.setEncoding('utf8')
        let body = ''
        response.on('data', (chunk: string) => {
          if (finished) return
          body += chunk
          if (body.length > 65536) finish()
        })
        response.on('end', () => {
          if (finished) return
          try {
            const remote: unknown = JSON.parse(body)?.version
            if (isNewer(remote, currentVersion)) {
              const lines = [
                'Update available: @romabeckman/hrns',
                `${currentVersion} → ${remote}`,
                'Run: npm install -g @romabeckman/hrns@latest',
              ]
              const width = Math.max(...lines.map(line => line.length))
              const border = '─'.repeat(width + 2)
              finish([`┌${border}┐`, ...lines.map(line => `│ ${line.padEnd(width)} │`), `└${border}┘`].join('\n'))
              return
            }
          } catch { /* Invalid responses must never affect the command. */ }
          finish()
        })
      })
      request.on('socket', socket => socket.unref())
      request.on('error', () => finish())
    } catch {
      finish()
    }
  })
}
