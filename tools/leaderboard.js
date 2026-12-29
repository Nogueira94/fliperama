import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import sqlite from 'node-sqlite3-wasm'
import { MAX_NAME, MAX_SCORE, TOP, playerName, validScore } from '../public/js/score-rules.js'

const BODY_LIMIT = 1024

function openBoard(directory) {
  mkdirSync(directory, { recursive: true })
  const db = new sqlite.Database(join(directory, 'scores.sqlite'))
  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS scores (
        id INTEGER PRIMARY KEY,
        run TEXT UNIQUE,
        name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND ${MAX_NAME}),
        score INTEGER NOT NULL CHECK(score BETWEEN 0 AND ${MAX_SCORE})
      ) STRICT;
      CREATE INDEX IF NOT EXISTS ranking ON scores(score DESC, id ASC);
    `)
    return db
  } catch (error) {
    db.close()
    throw error
  }
}

function json(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(data))
}

async function readEntry(req, res) {
  const error = (status, message) => json(res, status, { error: message })
  if (req.headers['sec-fetch-site'] === 'cross-site') return error(403, 'Origem inválida.')
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return error(415, 'Envie JSON.')
  }
  const chunks = []
  let bytes = 0
  for await (const chunk of req) {
    bytes += chunk.length
    if (bytes > BODY_LIMIT) return error(413, 'Envio muito grande.')
    chunks.push(chunk)
  }
  let data
  try {
    data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)))
  } catch {
    return error(400, 'JSON inválido.')
  }
  const name = playerName(data?.name)
  if (!name || !validScore(data?.score)) return error(400, 'Nome ou pontuação inválidos.')
  const { score, run } = data
  if (run !== undefined && (typeof run !== 'string' || !/^[a-f0-9]{32}$/.test(run))) {
    return error(400, 'Identificador de partida inválido.')
  }
  return { name, score, run: run ?? null }
}

export function leaderboard(directory) {
  let db
  return {
    close() { db?.close() },
    async handle(req, res) {
      if (!['GET', 'HEAD', 'POST'].includes(req.method)) {
        res.setHeader('Allow', 'GET, HEAD, POST')
        return json(res, 405, { error: 'Método inválido.' })
      }
      const post = req.method === 'POST'
      const entry = post && await readEntry(req, res)
      if (post && !entry) return
      // An unavailable volume should only affect the API. A subsequent
      // request can reopen it without restarting the static game.
      db ??= openBoard(directory)
      let id
      let status = 200
      if (post) {
        const { run, name, score } = entry
        // A retry after a lost response must not add another copy of a run.
        const result = db.run('INSERT INTO scores(run, name, score) VALUES (?, ?, ?) ON CONFLICT(run) DO NOTHING',
          [run, name, score])
        if (result.changes) {
          id = result.lastInsertRowid
          status = 201
        } else {
          const previous = db.get('SELECT id, name, score FROM scores WHERE run = ?', [run])
          if (previous.name !== name || previous.score !== score) {
            return json(res, 409, { error: 'Partida já registrada com outros dados.' })
          }
          id = previous.id
        }
      }
      const scores = db.all('SELECT id, name, score FROM scores ORDER BY score DESC, id ASC LIMIT ?', [TOP])
      json(res, status, { id, scores })
    },
  }
}
