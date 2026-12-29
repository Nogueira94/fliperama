import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../public/', import.meta.url))
const port = Number(process.env.PORT ?? 4173)
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
}

createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    const file = path.resolve(root, pathname === '/' ? 'index.html' : '.' + pathname)
    const type = mime[path.extname(file)]
    if (!file.startsWith(root) || !type) throw new Error('Invalid path')
    const content = await readFile(file)
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }).end(content)
  } catch {
    res.writeHead(404).end()
  }
}).listen(port, '127.0.0.1', () => console.log(`Hugatto em http://127.0.0.1:${port}`))
