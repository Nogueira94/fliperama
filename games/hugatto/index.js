import { fileURLToPath } from 'node:url'
import { json } from '../../server/http.js'
import { serveFile } from '../../server/static.js'
import { leaderboard } from './leaderboard.js'
import { hugattoTelegram } from './telegram.js'

const publicRoot = fileURLToPath(new URL('./public/', import.meta.url))

export const hugatto = {
  id: 'hugatto',
  create({ mount, env, dataDir, config, store }) {
    const board = leaderboard(env.HUGATTO_DATA_DIR || dataDir)
    let telegram
    if (config) {
      try {
        telegram = hugattoTelegram({ mount, env, config, sessions: store.sessions(), board })
      } catch {
        console.error('Hugatto desativado no Telegram. Verifique a origem e o nome curto do jogo.')
      }
    }

    return {
      telegram: telegram?.entry,
      legacyPath(path) {
        return ['/', '/index.html', '/telegram', '/api/scores', '/style.css'].includes(path) ||
          ['/api/telegram/', '/assets/', '/js/'].some(prefix => path.startsWith(prefix))
      },
      async handle(req, res, path, prefix) {
        if (path === '/api/scores') return board.handle(req, res)
        if (path === '/api/telegram/session' || path === '/api/telegram/scores') {
          if (!telegram) return json(res, 404, { error: 'Telegram indisponível.' })
          return telegram.handle(req, res, path, prefix)
        }
        if (path.startsWith('/api/')) return json(res, 404, { error: 'Rota desconhecida.' })
        const launch = path === '/telegram'
        return serveFile(req, res, publicRoot, path === '/' || launch ? '/index.html' : path, { noStore: launch })
      },
      close: board.close,
    }
  },
}
