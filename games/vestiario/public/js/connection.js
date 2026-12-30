/* Conexão com as salas. Cai e volta sozinha enquanto a pessoa estiver no multiplayer. */
import { api } from './telegram.js'

const REPLACED = 4001
const SILENCE = 6000
const GIVE_UP = 40000

/* on: { message, lost, failed(reason) } — reason: 'replaced', 'session' ou 'network' */
export function connect(on) {
  const url = new URL('telegram/rooms', api)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  let socket,
    retry,
    beat,
    heard = 0,
    tries = 0,
    since = performance.now(),
    done = false

  function stop() {
    done = true
    clearTimeout(retry)
    clearInterval(beat)
    if (socket) socket.close()
  }
  async function dropped() {
    clearInterval(beat)
    if (!tries) since = performance.now()
    on.lost()
    /* o navegador não diz por que recusaram a conexão, então pergunta se a sessão ainda vale */
    if (tries++ && (await fetch(new URL('telegram/session', api), { cache: 'no-store' }).catch(() => null))?.status === 401) {
      if (!done) on.failed('session')
      return stop()
    }
    if (done) return
    if (performance.now() - since > GIVE_UP) {
      stop()
      return on.failed('network')
    }
    retry = setTimeout(open, Math.min(3000, 300 * 2 ** tries))
  }
  function open() {
    const ws = new WebSocket(url)
    socket = ws
    heard = performance.now()
    const live = () => socket === ws && !done
    const fail = () => {
      if (!live()) return
      socket = null
      ws.close()
      dropped()
    }
    clearInterval(beat)
    beat = setInterval(() => {
      if (performance.now() - heard > SILENCE) return fail()
      send({ t: 'ping', n: performance.now() })
    }, 1000)
    ws.onopen = () => live() && send({ t: 'ping', n: performance.now() })
    ws.onmessage = e => {
      if (!live()) return
      heard = performance.now()
      tries = 0
      on.message(JSON.parse(e.data))
    }
    ws.onclose = e => {
      if (e.code === REPLACED && live()) {
        stop()
        on.failed('replaced')
      } else fail()
    }
  }
  function send(message) {
    if (socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message))
  }
  open()
  return { send, stop }
}
