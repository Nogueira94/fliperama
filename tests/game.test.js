import test from 'node:test'
import assert from 'node:assert/strict'
import { RULES, RIVALS, advance, fillTrack, flap, startGame, tilt, touchesTower } from '../public/js/game.js'

function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2 ** 32
  }
}

test('impulso substitui a velocidade, gravidade age e o chão encerra a partida', () => {
  const game = startGame()
  advance(game, 0.4)
  assert.ok(game.y < RULES.startY)
  assert.ok(tilt(game.vy) > 0)
  flap(game)
  flap(game)
  assert.equal(game.vy, -RULES.impulse)
  assert.ok(tilt(game.vy) < 0)
  const fall = startGame()
  advance(fall, 2)
  assert.equal(fall.hit, 'ground')
  assert.equal(fall.score, 0)
  assert.equal(fall.y, RULES.floor - RULES.radius)
  const end = { ...fall }
  flap(fall)
  advance(fall, 5)
  assert.deepEqual(fall, end)
})

test('o teto mantém o personagem visível sem encerrar a partida', () => {
  const game = startGame()
  for (let i = 0; i < 13; i++) {
    flap(game)
    advance(game, 0.1)
  }
  assert.equal(game.hit, null)
  assert.ok(game.y >= RULES.heroSize / 2)
  assert.ok(game.y < RULES.heroSize)
})

test('os dois lados de uma abertura colidem e as quinas dão folga', () => {
  for (const sign of [-1, 1]) {
    const game = startGame()
    const gate = game.gates[0]
    game.distance = gate.x
    game.y = gate.center + sign * (gate.gap / 2 - RULES.radius + 3)
    game.vy = 0
    advance(game, RULES.step)
    assert.equal(game.hit, gate.rival)
    assert.equal(game.score, 0)
  }
  assert.equal(touchesTower(0, RULES.radius), false)
  assert.equal(touchesTower(60, 16), false)
  assert.equal(touchesTower(55, 6), true)
  assert.equal(touchesTower(58, -110), false)
  assert.equal(touchesTower(45, -110), true)
})

test('só conta um ponto depois que o par inteiro ficou para trás', () => {
  const game = startGame()
  const gate = game.gates[0]
  game.y = gate.center
  game.vy = 0
  game.distance = gate.x + RULES.gateWidth / 2
  advance(game, 0.1)
  assert.equal(game.score, 0)
  advance(game, 0.1)
  assert.equal(game.score, 1)
  advance(game, 0.2)
  assert.equal(game.score, 1)
  assert.ok(gate.passed)
  const fresh = startGame()
  assert.equal(fresh.score, 0)
  assert.equal(fresh.hit, null)
  assert.equal(fresh.distance, 0)
  assert.equal(fresh.gates[0].passed, false)
})

test('o mesmo voo a 20, 30, 60, 90, 120 e 144 quadros/s tem o mesmo resultado', () => {
  function fly(fps) {
    const game = startGame(seeded(123))
    for (let frame = 0; frame < fps * 5; frame++) {
      if (frame % (fps / 2) === 0) flap(game)
      advance(game, 1 / fps)
    }
    return [game.distance, game.elapsed, game.y, game.vy, game.hit, game.score]
  }
  const reference = fly(60)
  assert.ok(reference[0] > RULES.firstGate / 2)
  for (const fps of [20, 30, 90, 120, 144]) assert.deepEqual(fly(fps), reference)
})

test('sequências longas respeitam margens, espaçamento e rotação dos rivais', () => {
  const game = startGame(seeded(315))
  fillTrack(game, RULES.spacing * 10000)
  const gates = game.gates
  for (const [i, gate] of gates.entries()) {
    assert.ok(gate.gap >= RULES.minGap)
    assert.ok(gate.center - gate.gap / 2 >= RULES.minTower)
    assert.ok(gate.center + gate.gap / 2 <= RULES.floor - RULES.minTower)
    if (i > 0) {
      assert.ok(gate.x - gates[i - 1].x >= RULES.minSpacing)
      assert.ok(Math.abs(gate.center - gates[i - 1].center) <= RULES.maxShift)
      assert.notEqual(gate.rival, gates[i - 1].rival)
    }
    if ((i + 1) % RIVALS.length === 0) {
      const bag = gates.slice(i + 1 - RIVALS.length, i + 1)
      assert.equal(new Set(bag.map(g => g.rival)).size, RIVALS.length)
    }
  }
})

test('o jogo continua atravessável mesmo na dificuldade máxima e ao girar a tela', () => {
  for (let seed = 0; seed < 100; seed++) {
    const game = startGame(seeded(seed))
    // This pilot sees only the next unpassed gate and taps at 30 Hz or less.
    while (!game.hit && game.score < 100 && game.elapsed < 200) {
      const next = game.gates.find(g => !g.passed)
      if (game.y >= next.center + 25 && game.vy >= 0) flap(game)
      const portrait = game.score % 2 === 0
      advance(game, 1 / 30, portrait ? 85 : 510, portrait ? 210 : 1460)
      assert.ok(game.gates.length < 13)
    }
    assert.equal(game.score, 100, 'seed ' + seed)
    assert.equal(game.hit, null)
  }
})
