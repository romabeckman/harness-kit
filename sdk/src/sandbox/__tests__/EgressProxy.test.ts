import { spawn, type ChildProcess } from 'node:child_process'
import { createServer, get } from 'node:http'
import { once } from 'node:events'
import { connect, createServer as createTcpServer, type Server } from 'node:net'
import { describe, expect, it } from 'vitest'
import { SANDBOX_PROXY_SOURCE } from '../DockerSandboxProvider'

interface RunningProxy {
  readonly child: ChildProcess
  readonly port: number
  nextLine(): Promise<string>
}

describe('sandbox egress proxy', () => {
  it.each(['CONNECT', 'HTTP'])('survives a client reset during an allowed %s exchange', async method => {
    const target = createTcpServer(socket => {
      socket.on('error', () => {})
      socket.on('data', () => {
        if (method === 'HTTP') socket.write('HTTP/1.1 200 OK\r\nContent-Length: 10000000\r\n\r\n')
        const interval = setInterval(() => socket.write(Buffer.alloc(65536)), 1)
        socket.on('close', () => clearInterval(interval))
      })
    })
    await listen(target)
    const blockedTarget = createServer((_request, response) => response.end('unexpected'))
    await listen(blockedTarget)
    const port = portOf(target)
    const proxy = await startProxy(allowPort(port))
    try {
      const client = connect(proxy.port, '127.0.0.1')
      client.on('error', () => {})
      await once(client, 'connect')
      client.write(method === 'CONNECT'
        ? `CONNECT 127.0.0.1:${port} HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\n\r\n`
        : `GET http://127.0.0.1:${port}/private?token=do-not-log HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\n\r\n`)
      if (method === 'CONNECT') {
        await once(client, 'data')
        client.write('trigger')
      }
      await once(client, 'data')
      client.resetAndDestroy()
      await once(client, 'close')
      const denied = await requestThroughProxy(proxy.port, `http://user:secret@127.0.0.1:${portOf(blockedTarget)}/private?token=do-not-log`)
      expect(denied.status).toBe(403)
      const event = await proxy.nextLine()
      expect(JSON.parse(event)).toMatchObject({ type: 'SandboxNetworkBlocked' })
      expect(event).not.toContain('secret')
      expect(event).not.toContain('do-not-log')
      expect(proxy.child.exitCode).toBeNull()
    } finally {
      proxy.child.kill()
      await Promise.all([close(target), close(blockedTarget)])
    }
  })
  it('F09/F14: permits only exact configured destinations and logs blocked hosts without URL data', async () => {
    const allowedTarget = createServer((_request, response) => response.end('allowed response'))
    const blockedTarget = createServer((_request, response) => response.end('should never be reached'))
    await listen(allowedTarget)
    await listen(blockedTarget)
    const allowedPort = portOf(allowedTarget)
    const blockedPort = portOf(blockedTarget)
    const proxy = await startProxy(allowPort(allowedPort))

    try {
      const allowedResponse = await requestThroughProxy(proxy.port, `http://127.0.0.1:${allowedPort}/safe`)
      expect(allowedResponse).toEqual({ status: 200, body: 'allowed response' })

      const blockedResponse = await requestThroughProxy(
        proxy.port,
        `http://user:secret@127.0.0.1:${blockedPort}/private?token=do-not-log`,
      )
      expect(blockedResponse).toMatchObject({ status: 403, body: 'Destination denied by sandbox policy' })
      const event = JSON.parse(await proxy.nextLine()) as Record<string, unknown>
      expect(event).toMatchObject({
        type: 'SandboxNetworkBlocked',
        phase: 'development',
        destination: { host: '127.0.0.1', port: blockedPort, protocol: 'tcp' },
      })
      expect(JSON.stringify(event)).not.toContain('secret')
      expect(JSON.stringify(event)).not.toContain('do-not-log')
    } finally {
      proxy.child.kill()
      await Promise.all([close(allowedTarget), close(blockedTarget)])
    }
  })
})

function allowPort(port: number): string {
  return JSON.stringify([{ host: '127.0.0.1', port, protocol: 'tcp' }])
}

async function listen(server: Server): Promise<void> {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
}

function portOf(server: Server): number {
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Expected a TCP listener')
  return address.port
}

async function close(server: Server): Promise<void> {
  if (!server.listening) return
  await new Promise<void>(resolve => server.close(() => resolve()))
}

async function startProxy(allowlist: string): Promise<RunningProxy> {
  const reservation = createServer()
  reservation.listen(0, '127.0.0.1')
  await once(reservation, 'listening')
  const port = portOf(reservation)
  await close(reservation)

  const child = spawn(process.execPath, ['-e', SANDBOX_PROXY_SOURCE], {
    env: {
      ...process.env,
      HARNESS_PROXY_PORT: String(port),
      HARNESS_PROXY_PHASE: 'development',
      HARNESS_PROXY_ALLOWLIST: allowlist,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  })
  const queuedLines: string[] = []
  const waiters: Array<(line: string) => void> = []
  let buffer = ''
  child.stdout.on('data', chunk => {
    buffer += chunk.toString()
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    for (const line of lines.filter(Boolean)) {
      const waiter = waiters.shift()
      if (waiter) waiter(line)
      else queuedLines.push(line)
    }
  })
  const nextLine = () => queuedLines.length
    ? Promise.resolve(queuedLines.shift()!)
    : new Promise<string>(resolve => waiters.push(resolve))
  const ready = await nextLine()
  expect(ready).toBe('HARNESS_PROXY_READY')
  return { child, port, nextLine }
}

async function requestThroughProxy(proxyPort: number, url: string): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const request = get({ hostname: '127.0.0.1', port: proxyPort, path: url }, response => {
      let body = ''
      response.setEncoding('utf8')
      response.on('data', chunk => { body += chunk })
      response.on('end', () => resolve({ status: response.statusCode ?? 0, body }))
    })
    request.on('error', reject)
  })
}
