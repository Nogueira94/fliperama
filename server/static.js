import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'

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

export async function serveFile(req, res, root, filename, { noStore = false } = {}) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }
  const type = mime[path.extname(filename)]
  if (!type || !/^\/(?:[\w-]+\/)*[\w-]+\.[\w]+$/.test(filename)) {
    res.writeHead(404).end()
    return
  }
  try {
    const file = path.join(root, filename)
    const { size, mtimeMs } = await stat(file)
    const tag = `W/"${size}-${mtimeMs}"`
    res.setHeader('Cache-Control', noStore ? 'no-store' : 'no-cache')
    if (!noStore) res.setHeader('ETag', tag)
    if (!noStore && req.headers['if-none-match'] === tag) {
      res.writeHead(304).end()
      return
    }
    const content = req.method === 'HEAD' ? undefined : await readFile(file)
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': content?.length ?? size })
    res.end(content)
  } catch {
    res.writeHead(404).end()
  }
}
