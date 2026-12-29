import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { json } from './http.js'
import { leaderboard } from './leaderboard.js'
import { telegram, telegramConfig } from './telegram.js'

const root = fileURLToPath(new URL('../public/', import.meta.url))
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

export function createHugattoServer(env = process.env, options) {
  const directory = env.HUGATTO_DATA_DIR || fileURLToPath(new URL('../data/', import.meta.url))
  const board = leaderboard(directory)
  let bot
  try {
    const config = telegramConfig(env)
    if (config) bot = telegram(config, directory, board, options)
  } catch {
    console.error('Telegram desativado. Verifique as variáveis TELEGRAM_* no servidor.')
  }
  const server = createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Content-Security-Policy', "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'")
    const pathname = req.url.split('?')[0]
    try {
      if (pathname === '/api/scores') return await board.handle(req, res)
      if (pathname.startsWith('/api/telegram/')) {
        if (!bot) return json(res, 404, { error: 'Telegram indisponível.' })
        return await bot.handle(req, res, pathname)
      }
      await serveFile(req, res, pathname)
    } catch {
      if (req.aborted) return
      // Fetch errors can include credentials. Never print raw exceptions or requests.
      const error = pathname === '/api/scores' ? 'Placar indisponível.' : 'Telegram indisponível.'
      console.error(error)
      json(res, 503, { error })
    }
  })
  server.on('close', () => {
    bot?.close()
    board.close()
  })
  return server
}

async function serveFile(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }
  const launch = pathname === '/telegram'
  const file = pathname === '/' || launch ? '/index.html' : pathname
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
    res.setHeader('Cache-Control', launch ? 'no-store' : 'no-cache')
    if (!launch) res.setHeader('ETag', tag)
    if (!launch && req.headers['if-none-match'] === tag) {
      res.writeHead(304).end()
      return
    }
    const content = req.method === 'HEAD' ? undefined : await readFile(filename)
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': content?.length ?? size })
    res.end(content)
  } catch {
    res.writeHead(404).end()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = createHugattoServer()
  const port = Number(process.env.PORT ?? 4173)
  const host = process.env.HOST || '127.0.0.1'
  server.listen(port, host, () => console.log(`Hugatto em http://${host}:${server.address().port}`))
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close())
}
