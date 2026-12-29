import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { leaderboard } from './leaderboard.js'

const root = fileURLToPath(new URL('../public/', import.meta.url))
const board = leaderboard(process.env.HUGATTO_DATA_DIR || fileURLToPath(new URL('../data/', import.meta.url)))
const port = Number(process.env.PORT ?? 4173)
const host = process.env.HOST || '127.0.0.1'
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.mp3': 'audio/mpeg',
}

const server = createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('Content-Security-Policy', "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'")
  const pathname = req.url.split('?')[0]
  if (pathname === '/api/scores') {
    try {
      await board.handle(req, res)
    } catch (error) {
      if (req.aborted) return
      console.error('Erro no placar:', error.message)
      res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify({ error: 'Placar indisponível.' }))
    }
    return
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }
  const file = pathname === '/' ? '/index.html' : pathname
  const type = mime[path.extname(file)]
  if (!type || !/^\/(?:[\w-]+\/)*[\w-]+\.[\w]+$/.test(file)) {
    res.writeHead(404).end()
    return
  }
  try {
    // Let returning players revalidate large panoramas and the MP3 without
    // downloading them again. The ranking always bypasses the cache.
    const filename = path.join(root, file)
    const { size, mtimeMs } = await stat(filename)
    const tag = `W/"${size}-${mtimeMs}"`
    res.setHeader('Cache-Control', 'no-cache')
    res.setHeader('ETag', tag)
    if (req.headers['if-none-match'] === tag) {
      res.writeHead(304).end()
      return
    }
    const content = req.method === 'HEAD' ? undefined : await readFile(filename)
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': content?.length ?? size })
    res.end(content)
  } catch {
    res.writeHead(404).end()
  }
})

server.listen(port, host, () => console.log(`Hugatto em http://${host}:${server.address().port}`))
server.on('close', () => board.close())
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close())
