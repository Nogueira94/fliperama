/* Salas: lista, criação, espera e o que o servidor avisa durante a partida online. */
import { config as C } from './config.js'
import { connect } from './connection.js'
import { MAX_ROOMS } from './score-rules.js'
import { reopen } from './telegram.js'

const $ = id => document.getElementById(id)
const other = key => Object.keys(C.characters).find(k => k !== key)
const FAILED = {
  session: reopen,
  replaced: 'O multiplayer foi aberto em outro lugar com a sua conta.',
  network: 'Não foi possível conectar às salas. Verifique a internet e tente de novo.',
}

/* game: { show, screen, begin, state, events, end, note, sleep } — o que a tela principal faz com cada aviso */
export function multiplayer(game) {
  let link = null,
    yours = null,
    rival = '',
    canceled = false,
    failed = false

  function status(text, retry = false) {
    $('rooms-status').textContent = text
    $('rooms-status').hidden = !text
    $('rooms-retry').hidden = !retry
  }
  function closed(text) {
    link = null
    yours = null
    failed = true
    $('room-list').replaceChildren()
    status(text, true)
    if (game.screen() === 'result' || game.screen() === 'ranking') noRematch('')
    else game.show('rooms')
  }

  function open() {
    if (link || failed) return
    yours = null
    $('room-list').replaceChildren()
    status('Procurando salas…')
    link = connect({
      message: m => on[m.t] && on[m.t](m),
      lost() {
        const s = game.screen()
        if (s === 'play' || s === 'pause') game.note('Sem conexão. Tentando voltar…')
        else if (s === 'rooms') {
          $('room-list').replaceChildren()
          status('Sem conexão com as salas. Tentando de novo…')
        } else if (s === 'result' || s === 'ranking') noRematch('')
        game.sleep()
      },
      failed: reason => closed(FAILED[reason]),
    })
  }
  /* sair avisa o servidor: em jogo, vale derrota */
  function close() {
    failed = false
    if (!link) return
    link.send({ t: 'leave' })
    link.stop()
    link = null
    yours = null
  }
  function leave() {
    if (!link) return
    link.send({ t: 'leave' })
    yours = null
    canceled = true
  }

  function slot(room) {
    const card = document.createElement('li'),
      text = document.createElement('div'),
      title = document.createElement('bdi'),
      info = document.createElement('small'),
      button = document.createElement('button')
    button.className = 'btn'
    button.type = 'button'
    text.append(title, info)
    card.append(text, button)
    if (!room) {
      card.className = 'free'
      title.textContent = 'Sala livre'
      info.textContent = 'Você escolhe o tempo e espera o rival.'
      button.textContent = 'Criar sala'
      button.dataset.go = 'create'
      return card
    }
    title.textContent = room.names.join(' x ')
    if (room.state === 'playing') info.textContent = 'Em jogo · ' + room.duration + ' s'
    else {
      const away = room.state === 'away'
      info.textContent =
        room.duration + ' s · ' + (away ? 'saiu por um instante' : 'você joga com ' + C.characters[other(room.character)].name)
      button.classList.add('main')
      button.textContent = 'Entrar'
      button.disabled = away
      button.onclick = () => {
        status('')
        canceled = false
        link.send({ t: 'join', room: room.id })
      }
    }
    if (room.state === 'playing') button.remove()
    return card
  }

  function noRematch(text) {
    $('again').hidden = true
    $('rematch').textContent = text
    $('rematch').hidden = !text
  }

  const on = {
    rooms(m) {
      const s = game.screen()
      yours = m.yours
      const cards = m.rooms.map(slot)
      while (cards.length < MAX_ROOMS) cards.push(slot())
      $('room-list').replaceChildren(...cards)
      if ($('rooms-status').textContent.endsWith('…')) status('')
      const mine = m.rooms.find(room => room.id === yours)
      if (mine && mine.state !== 'playing') {
        if (canceled) return
        $('waiting-info').textContent =
          'Partida de ' + mine.duration + ' segundos. Você joga com ' + C.characters[mine.character].name + '.'
        if (s === 'rooms' || s === 'create') game.show('waiting')
      } else if (!mine) {
        canceled = false
        if (s === 'waiting') game.show('rooms')
        /* voltou depois do prazo: a partida já foi encerrada */
        if (s === 'play' || s === 'pause') {
          status('A partida terminou enquanto você estava sem conexão.')
          game.show('rooms')
        }
      }
    },
    start(m) {
      if (canceled) return
      rival = m.names[1 - m.side]
      status('')
      $('rematch').hidden = true
      $('again').hidden = false
      game.begin(m)
    },
    s: m => game.state(m),
    e: m => game.events(m.list),
    away: m => game.note('Esperando ' + m.name + ' voltar…'),
    end: m => game.end(m),
    again(m) {
      $('rematch').hidden = false
      $('rematch').textContent = m.mine ? 'Esperando ' + rival + ' aceitar…' : rival + ' quer revanche!'
      $('again').hidden = m.mine
    },
    closed(m) {
      yours = null
      const s = game.screen()
      if (s === 'result' || s === 'ranking') noRematch(m.name ? m.name + ' saiu da sala.' : 'A sala fechou por falta de resposta.')
      else if (m.reason === 'idle') status('A sala fechou porque ninguém entrou a tempo.')
    },
    error(m) {
      status(m.text)
      if (game.screen() === 'create') game.show('rooms')
    },
    pong: m => game.delay((performance.now() - m.n) / 1000),
  }

  $('cancel-room').addEventListener('click', () => {
    leave()
    game.show('rooms')
  })
  $('rooms-retry').addEventListener('click', () => {
    failed = false
    open()
  })

  return {
    open,
    close,
    leave,
    create(duration, character) {
      status('')
      canceled = false
      if (link) link.send({ t: 'create', duration, character })
      else game.show('rooms')
    },
    again: () => link && link.send({ t: 'again' }),
    input: k => link && link.send({ t: 'i', k }),
  }
}
