// Play locally without Telegram: a real server with a fake Bot API and temporary data.
// Each address keeps its own cookie, so one browser can be both players.
import { config, fixture, gateway } from './fixture.js'

const cleanup = []
const t = { after: task => cleanup.unshift(task) }
const game = await fixture(t)
const site = await gateway(t, game.address, {
  port: Number(process.env.PORT ?? 4176),
  async open(path) {
    const id = Number(/^\/jogador([12])$/.exec(path)?.[1])
    if (id) return (await game.launch({ id, first_name: 'Jogador ' + id })).href.replace(config.VESTIARIO_ORIGIN, '')
  },
})
console.log(`Abra em duas janelas lado a lado:\n  ${site.url}/jogador1\n  ${site.url.replace('127.0.0.1', 'localhost')}/jogador2\nCtrl+C encerra e apaga os dados.`)
process.once('SIGINT', async () => {
  for (const task of cleanup) await task()
  process.exit()
})
