import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { json } from '../../server/http.js'
import { serveFile } from '../../server/static.js'
import { leaderboard } from './leaderboard.js'
import { createRooms } from './rooms.js'
import { roomSockets } from './sockets.js'
import { vestiarioTelegram } from './telegram.js'

const publicRoot = fileURLToPath(new URL('./public/', import.meta.url))

export const vestiario = {
  id: 'vestiario',
  create({ mount, env, dataDir, config, store }) {
    const board = leaderboard(env.VESTIARIO_DATA_DIR || join(dataDir, 'vestiario'))
    let telegram
    let sockets
    if (config) {
      try {
        const rooms = createRooms({
          save: board.duel, invite: code => `https://t.me/${config.username}?start=vestiario-${code}`,
        })
        telegram = vestiarioTelegram({ mount, env, config, sessions: store.sessions('vestiario'), board, rooms })
        sockets = roomSockets({ telegram, rooms })
      } catch {
        console.error('Vestiário desativado no Telegram. Verifique a origem do jogo.')
      }
    }

    return {
      telegram: telegram?.entry,
      // On its own domain, the root address opens the game.
      legacyPath: path => path === '/',
      async handle(req, res, path, prefix) {
        if (!prefix) return res.writeHead(302, { Location: mount + '/' }).end()
        if (['session', 'scores', 'duels', 'rooms'].some(name => path === '/api/telegram/' + name)) {
          if (!telegram) return json(res, 404, { error: 'Telegram indisponível.' })
          return telegram.handle(req, res, path, prefix)
        }
        if (path.startsWith('/api/')) return json(res, 404, { error: 'Rota desconhecida.' })
        // Only the bot's link starts a match. The bare address shows how to open it.
        const launch = path === '/telegram'
        // Older WebKit does not match 'self' with WebSocket addresses.
        if (launch && telegram) {
          res.setHeader('Content-Security-Policy', res.getHeader('Content-Security-Policy') +
            `; connect-src 'self' ${telegram.hosts.map(host => 'wss://' + host).join(' ')}`)
        }
        return serveFile(req, res, publicRoot, path === '/' || launch ? '/index.html' : path, { noStore: launch })
      },
      upgrade: sockets && ((req, socket, head, path) =>
        path === '/api/telegram/rooms' && sockets.upgrade(req, socket, head)),
      // Open sockets would keep the server, and the container, from stopping.
      drain: () => sockets?.close(),
      close: board.close,
    }
  },
}
