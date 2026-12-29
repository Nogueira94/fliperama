// Short synthesized arcade effects. Audio starts only on user interaction.
const effects = {
  flap: ['triangle', 420, 890, .105, .055],
  point: ['sine', 840, 1440, .145, .085],
  switch: ['sine', 620, 480, .055, .065],
  hit: ['triangle', 260, 42, .32, .14],
}

export class Sound {
  play(event) {
    if (!this.enabled || !window.AudioContext) return
    try {
      const ctx = this.ctx ??= new AudioContext()
      if (ctx.state === 'suspended') ctx.resume().catch(() => {})
      const [wave, start, end, duration, volume] = effects[event]
      const now = ctx.currentTime
      const source = ctx.createOscillator()
      const gain = ctx.createGain()
      source.type = wave
      source.frequency.setValueAtTime(start, now)
      source.frequency.exponentialRampToValueAtTime(end, now + duration)
      gain.gain.setValueAtTime(0, now)
      gain.gain.linearRampToValueAtTime(volume, now + .006)
      gain.gain.exponentialRampToValueAtTime(.0001, now + duration)
      source.connect(gain).connect(ctx.destination)
      source.start(now)
      source.stop(now + duration)
    } catch {
      // The game remains playable when the browser denies audio output.
    }
  }
}
