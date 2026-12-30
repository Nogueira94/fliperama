/* O que o servidor e o navegador precisam combinar para jogar online. */
export const TICK = 120
/* quantos passos no futuro um comando pode chegar; mais do que isso é erro ou abuso */
export const MAX_LEAD = TICK

const ACTIONS = ['left', 'right', 'jump', 'kick', 'super']
export const ALL_BITS = (1 << ACTIONS.length) - 1

export const toBits = input => ACTIONS.reduce((bits, a, i) => bits | (input[a] ? 1 << i : 0), 0)
export const fromBits = bits => Object.fromEntries(ACTIONS.map((a, i) => [a, !!(bits & (1 << i))]))

/* controle do World que repete o último comando recebido */
export class Remote {
  constructor() {
    this.bits = 0
  }
  read() {
    return fromBits(this.bits)
  }
}
