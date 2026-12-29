import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join, relative, sep } from 'node:path'

const site = new URL(process.argv[2] ?? 'https://hugatto.dibre.fun/')
const root = fileURLToPath(new URL('../public/', import.meta.url))

async function* files(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isFile()) yield path
    if (entry.isDirectory()) yield* files(path)
  }
}

if (site.protocol === 'https:') {
  const insecure = new URL(site)
  insecure.protocol = 'http:'
  const redirect = await fetch(insecure, { method: 'HEAD', redirect: 'manual' })
  assert.equal(redirect.headers.get('location'), site.href)
  assert.ok([301, 302, 307, 308].includes(redirect.status))
}

let total = 0
for await (const path of files(root)) {
  const filename = relative(root, path).split(sep).join('/')
  const url = new URL(filename === 'index.html' ? './' : filename, site)
  const response = await fetch(url, { signal: AbortSignal.timeout(10000), redirect: 'error' })
  assert.equal(response.status, 200, filename)
  const local = await readFile(path)
  assert.ok(local.equals(Buffer.from(await response.arrayBuffer())), 'Arquivo divergente: ' + filename)
  total++
}
for (const name of ['Dockerfile', 'compose.yaml', 'README.md', '1798499989126.png']) {
  const response = await fetch(new URL(name, site), { method: 'HEAD', signal: AbortSignal.timeout(10000) })
  assert.equal(response.status, 404, name)
}
console.log(`${site.href} — ${total} arquivos idênticos. Os originais e a configuração estão fora da área pública.`)
