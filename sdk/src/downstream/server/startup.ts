import { HttpServer } from './HttpServer'

export function startServerFromEnvironment(): void {
  const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000
  const host = process.env.HOST ?? '127.0.0.1'
  const server = new HttpServer({ port, host })

  server
    .start()
    .then(() => {
      console.log(`[HRNS] Server started on http://${host}:${server.getPort()}`)
    })
    .catch((err) => {
      console.error('[HRNS] Failed to start server:', err)
      process.exit(1)
    })
}
