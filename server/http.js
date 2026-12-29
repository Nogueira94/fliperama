export function json(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(data))
}

export async function readJson(req, res, limit = 1024) {
  const error = (status, message) => json(res, status, { error: message })
  if (req.headers['sec-fetch-site'] === 'cross-site') return error(403, 'Origem inválida.')
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return error(415, 'Envie JSON.')
  }
  const chunks = []
  let bytes = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length
    if (bytes > limit) {
      req.resume()
      return error(413, 'Envio muito grande.')
    }
    chunks.push(chunk)
  }
  try {
    const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)))
    if (data && typeof data === 'object' && !Array.isArray(data)) return data
  } catch { /* Invalid UTF-8 or JSON. */ }
  return error(400, 'JSON inválido.')
}
