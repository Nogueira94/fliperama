const notification = 'assets/hello-moto.mp3'

// Short synthesized arcade effects. Audio starts only on user interaction.
const effects = {
  flap: ['triangle', 420, 890, .105, .055],
  point: ['sine', 840, 1440, .145, .085],
  switch: ['sine', 620, 480, .055, .065],
  hit: ['triangle', 260, 42, .32, .14],
}

export class Sound {
  constructor() {
    if (!window.AudioContext) {
      this.audio = new Audio(notification)
      return
    }
    // Fetch during the menu, but unlock and decode audio on a user gesture.
    this.sample = fetch(notification)
      .then(response => response.ok ? response.arrayBuffer() : null)
      .catch(() => null)
  }

  stopHit() {
    this.audio?.pause()
    if (this.playing) {
      this.playing.stop()
      this.playing = null
    }
  }

  play(event) {
    if (!this.enabled) return
    try {
      if (this.audio && event === 'hit') {
        this.audio.currentTime = 0
        this.audio.play().catch(() => {})
        return
      }
      if (!window.AudioContext) return
      const ctx = this.ctx ??= new AudioContext()
      if (ctx.state === 'suspended') ctx.resume().catch(() => {})
      this.clip ??= this.sample.then(data => data && ctx.decodeAudioData(data))
        .then(buffer => { this.hit = buffer })
        .catch(() => { /* Keep the synthesized hit as a fallback. */ })
      if (event === 'hit' && this.hit) {
        this.stopHit()
        const source = ctx.createBufferSource()
        source.buffer = this.hit
        source.connect(ctx.destination)
        source.start()
        this.playing = source
        return
      }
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
