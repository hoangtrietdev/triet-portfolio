/*
 * Tiny guitar rig on the Web Audio API. No samples: Karplus-Strong strings,
 * synthesised drums, one amp chain per channel. Nothing runs until ensure()
 * is called from a user gesture.
 */
export type Genre = 'rock' | 'jazz' | 'funk'

type Channel = {
  bpm: number
  swing: number // delay of off-beat steps, as a fraction of one 16th
  swingEvery: 2 | 4 // 2 = 16th swing, 4 = 8th swing
  t60: number // seconds for a plucked note to fall 60 dB
  bright: number // 0..1, brightness of the pluck
  drive: number // waveshaper amount, 0 = clean
  cutoff: number // amp tone low-pass (Hz)
  wet: number // reverb send
  wah: boolean
  lanes: number[] // game lane pitches, top string first
}

export const CHANNELS: Record<Genre, Channel> = {
  rock: {
    bpm: 124,
    swing: 0,
    swingEvery: 2,
    t60: 3.2,
    bright: 0.85,
    drive: 55,
    cutoff: 3400,
    wet: 0.14,
    wah: false,
    lanes: [659.25, 587.33, 493.88, 440, 392, 329.63],
  },
  jazz: {
    bpm: 96,
    swing: 0.67,
    swingEvery: 4,
    t60: 2.4,
    bright: 0.35,
    drive: 0,
    cutoff: 1900,
    wet: 0.3,
    wah: false,
    lanes: [659.25, 587.33, 523.25, 440, 392, 349.23],
  },
  funk: {
    bpm: 104,
    swing: 0.14,
    swingEvery: 2,
    t60: 0.7,
    bright: 0.95,
    drive: 4,
    cutoff: 4200,
    wet: 0.08,
    wah: true,
    lanes: [659.25, 587.33, 493.88, 440, 415.3, 329.63],
  },
}

/** Standard tuning, high e first (matches the string order on screen). */
export const OPEN_STRINGS = [329.63, 246.94, 196.0, 146.83, 110.0, 82.41]

const semis = (f: number, n: number) => f * Math.pow(2, n / 12)

type StepListener = (step: number, time: number) => void

class Rig {
  ctx: AudioContext | null = null
  genre: Genre = 'rock'
  enabled = false
  private master!: GainNode
  private ampIn!: GainNode
  private shaper!: WaveShaperNode
  private tone!: BiquadFilterNode
  private ampOut!: GainNode
  private send!: GainNode
  private bassBus!: GainNode
  private drumBus!: GainNode
  private noise!: AudioBuffer
  private cache = new Map<string, AudioBuffer>()
  private timer: ReturnType<typeof setInterval> | null = null
  private nextStep = 0
  startTime = 0
  private listeners = new Set<(on: boolean) => void>()
  stepListener: StepListener | null = null

  get channel() {
    return CHANNELS[this.genre]
  }
  get stepDur() {
    return 60 / this.channel.bpm / 4
  }
  get jamming() {
    return this.timer !== null
  }

  onChange(fn: (on: boolean) => void) {
    this.listeners.add(fn)
    return () => void this.listeners.delete(fn)
  }
  private emit() {
    this.listeners.forEach((fn) => fn(this.enabled))
  }

  /** Create or resume the context. Call from a user gesture. */
  ensure(): boolean {
    if (typeof window === 'undefined') return false
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!AC) return false
      this.ctx = new AC({ latencyHint: 'interactive' })
      this.build()
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
    if (!this.enabled) {
      this.enabled = true
      this.master.gain.setTargetAtTime(0.85, this.ctx.currentTime, 0.02)
      this.emit()
    }
    return true
  }

  setEnabled(on: boolean) {
    if (on) return void this.ensure()
    this.enabled = false
    this.stopJam()
    if (this.ctx) this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02)
    this.emit()
  }

  setGenre(g: Genre) {
    this.genre = g
    if (!this.ctx) return
    const c = this.channel
    const t = this.ctx.currentTime
    this.shaper.curve = c.drive ? driveCurve(c.drive) : null
    this.tone.frequency.setTargetAtTime(c.cutoff, t, 0.02)
    this.ampOut.gain.setTargetAtTime(c.drive > 20 ? 0.42 : 0.85, t, 0.02)
    this.send.gain.setTargetAtTime(c.wet, t, 0.05)
  }

  now() {
    return this.ctx ? this.ctx.currentTime - (this.ctx.outputLatency || this.ctx.baseLatency || 0) : 0
  }

  private build() {
    const ctx = this.ctx!
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -16
    comp.ratio.value = 4
    comp.attack.value = 0.004
    comp.release.value = 0.2
    comp.connect(ctx.destination)
    this.master = ctx.createGain()
    this.master.gain.value = 0
    this.master.connect(comp)

    const verb = ctx.createConvolver()
    verb.buffer = impulse(ctx, 1.8)
    this.send = ctx.createGain()
    this.send.connect(verb).connect(this.master)

    this.ampIn = ctx.createGain()
    this.shaper = ctx.createWaveShaper()
    this.shaper.oversample = '2x'
    this.tone = ctx.createBiquadFilter()
    this.tone.type = 'lowpass'
    this.tone.Q.value = 0.7
    this.ampOut = ctx.createGain()
    this.ampIn.connect(this.shaper).connect(this.tone).connect(this.ampOut)
    this.ampOut.connect(this.master)
    this.ampOut.connect(this.send)

    const bassLp = ctx.createBiquadFilter()
    bassLp.type = 'lowpass'
    bassLp.frequency.value = 900
    this.bassBus = ctx.createGain()
    this.bassBus.gain.value = 0.55
    this.bassBus.connect(bassLp).connect(this.master)

    this.drumBus = ctx.createGain()
    this.drumBus.gain.value = 0.5
    this.drumBus.connect(this.master)
    this.drumBus.connect(this.send)

    const n = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const d = n.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    this.noise = n
    this.setGenre(this.genre)
  }

  private string(freq: number, t60: number, bright: number) {
    const ctx = this.ctx!
    const key = `${freq.toFixed(2)}:${t60}:${bright}`
    const hit = this.cache.get(key)
    if (hit) return hit
    if (this.cache.size > 240) this.cache.clear()
    const sr = ctx.sampleRate
    const len = Math.floor(sr * Math.min(t60, 3.4))
    const buf = ctx.createBuffer(1, len, sr)
    const d = buf.getChannelData(0)
    const N = Math.max(2, Math.round(sr / freq))
    let prev = 0
    let mean = 0
    for (let i = 0; i < N && i < len; i++) {
      prev = bright * (Math.random() * 2 - 1) + (1 - bright) * prev
      d[i] = prev
      mean += prev
    }
    mean /= N
    for (let i = 0; i < N && i < len; i++) d[i] -= mean
    const fb = Math.pow(0.001, 1 / (freq * t60))
    for (let i = N; i < len; i++) d[i] = fb * 0.5 * (d[i - N] + (i - N - 1 >= 0 ? d[i - N - 1] : 0))
    let peak = 0
    for (let i = 0; i < len; i += 3) peak = Math.max(peak, Math.abs(d[i]))
    const g = peak ? 0.9 / peak : 1
    for (let i = 0; i < len; i++) d[i] *= g
    this.cache.set(key, buf)
    return buf
  }

  /** Pluck one guitar note through the amp. */
  pluck(freq: number, vel = 0.8, when = 0, short = false) {
    if (!this.enabled || !this.ctx) return
    const ctx = this.ctx
    const c = this.channel
    const t = Math.max(when, ctx.currentTime)
    const src = ctx.createBufferSource()
    src.buffer = this.string(freq, short ? Math.min(c.t60, 0.5) : c.t60, c.bright)
    const g = ctx.createGain()
    g.gain.value = 0.42 * vel
    if (c.wah) {
      const wah = ctx.createBiquadFilter()
      wah.type = 'peaking'
      wah.Q.value = 6
      wah.gain.value = 14
      wah.frequency.setValueAtTime(380, t)
      wah.frequency.exponentialRampToValueAtTime(2300, t + 0.09)
      wah.frequency.exponentialRampToValueAtTime(700, t + 0.35)
      src.connect(wah).connect(g)
    } else src.connect(g)
    g.connect(this.ampIn)
    src.start(t)
    src.onended = () => g.disconnect()
  }

  strum(freqs: number[], vel = 0.7, when = 0, spread = 0.014, short = false) {
    freqs.forEach((f, i) => this.pluck(f, vel * (0.85 + Math.random() * 0.15), when + i * spread, short))
  }

  /** Muted string: the "chk" of a missed or ghost note. */
  dead(vel = 0.5, when = 0) {
    if (!this.enabled || !this.ctx) return
    const ctx = this.ctx
    const t = Math.max(when, ctx.currentTime)
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 1700
    bp.Q.value = 2.5
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.5 * vel, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05)
    src.connect(bp).connect(g).connect(this.ampIn)
    src.start(t, Math.random() * 0.5, 0.06)
  }

  private bass(freq: number, when: number, vel = 0.8, len = 0.35) {
    const ctx = this.ctx!
    const src = ctx.createBufferSource()
    src.buffer = this.string(freq, 1.4, 0.4)
    const g = ctx.createGain()
    g.gain.setValueAtTime(vel, when)
    g.gain.setTargetAtTime(0, when + len, 0.04)
    src.connect(g).connect(this.bassBus)
    src.start(when)
    src.stop(when + len + 0.3)
  }

  private kick(t: number, vel = 1) {
    const ctx = this.ctx!
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.frequency.setValueAtTime(140, t)
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12)
    g.gain.setValueAtTime(0.9 * vel, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.32)
    o.connect(g).connect(this.drumBus)
    o.start(t)
    o.stop(t + 0.35)
  }

  private hiss(t: number, vel: number, type: BiquadFilterType, freq: number, decay: number) {
    const ctx = this.ctx!
    const s = ctx.createBufferSource()
    s.buffer = this.noise
    const f = ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = freq
    const g = ctx.createGain()
    g.gain.setValueAtTime(vel, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + decay)
    s.connect(f).connect(g).connect(this.drumBus)
    s.start(t, Math.random() * 0.5, decay + 0.02)
  }

  private snare(t: number, vel = 1) {
    this.hiss(t, 0.55 * vel, 'highpass', 1400, 0.16)
    const ctx = this.ctx!
    const o = ctx.createOscillator()
    o.type = 'triangle'
    o.frequency.setValueAtTime(210, t)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.35 * vel, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09)
    o.connect(g).connect(this.drumBus)
    o.start(t)
    o.stop(t + 0.1)
  }

  private hat(t: number, vel = 0.4, open = false) {
    this.hiss(t, 0.22 * vel, 'highpass', 7500, open ? 0.22 : 0.035)
  }

  private ride(t: number, vel = 0.4) {
    this.hiss(t, 0.16 * vel, 'bandpass', 6200, 0.38)
  }

  /** When step k of the current jam sounds, swing included. */
  stepTime(k: number) {
    const c = this.channel
    const off = c.swing && k % c.swingEvery === c.swingEvery / 2 ? c.swing * this.stepDur : 0
    return this.startTime + k * this.stepDur + off
  }

  /** Start the backing groove for the current channel. Returns its start time. */
  startJam(delay = 0.12) {
    if (!this.ensure() || !this.ctx) return 0
    this.stopJam()
    this.startTime = this.ctx.currentTime + delay
    this.nextStep = 0
    const tick = () => {
      const ctx = this.ctx!
      while (this.stepTime(this.nextStep) < ctx.currentTime + 0.14) {
        const t = this.stepTime(this.nextStep)
        this.play(this.nextStep, t)
        this.stepListener?.(this.nextStep, t)
        this.nextStep++
      }
    }
    tick()
    this.timer = setInterval(tick, 25)
    this.emit()
    return this.startTime
  }

  stopJam() {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    this.stepListener = null
    this.emit()
  }

  private play(k: number, t: number) {
    const s = k % 16
    const bar = Math.floor(k / 16) % 4
    if (this.genre === 'rock') {
      const roots = [82.41, 65.41, 73.42, 61.74]
      const r = roots[bar]
      if (s === 0 || s === 8 || s === 10 || (bar === 3 && s === 14)) this.kick(t)
      if (s === 4 || s === 12) this.snare(t)
      if (s % 2 === 0) this.hat(t, s % 4 === 0 ? 0.7 : 0.4)
      if (s % 2 === 0) this.bass(r, t, 0.75, this.stepDur * 1.6)
      if (s === 0) this.strum([r * 2, r * 3, r * 4], 0.32, t, 0.012)
    } else if (this.genre === 'jazz') {
      const chords = [
        { r: 73.42, third: 3, sev: 10 },
        { r: 98.0, third: 4, sev: 10 },
        { r: 65.41, third: 4, sev: 11 },
        { r: 110.0, third: 4, sev: 10 },
      ]
      const ch = chords[bar]
      const next = chords[(bar + 1) % 4]
      if ([0, 4, 6, 8, 12, 14].includes(s)) this.ride(t, s === 6 || s === 14 ? 0.5 : 0.8)
      if (s === 4 || s === 12) this.hat(t, 0.5)
      if (s % 4 === 0) this.kick(t, 0.18)
      if (s % 4 === 0) {
        const beat = s / 4
        const walk = [ch.r, semis(ch.r, ch.third), semis(ch.r, 7), semis(next.r < ch.r * 0.8 ? next.r * 2 : next.r, -1)]
        this.bass(walk[beat], t, 0.9, this.stepDur * 3.4)
      }
      if (s === 0 || s === 6) {
        const r3 = ch.r * 2
        this.strum([r3, semis(r3, ch.third), semis(r3, 7), semis(r3, ch.sev), semis(r3, 14)], s === 0 ? 0.3 : 0.22, t, 0.02, s === 6)
      }
    } else {
      const a9 = bar === 3
      const shift = a9 ? 5 : 0
      if (s === 0 || s === 6 || s === 10) this.kick(t)
      if (s === 4 || s === 12) this.snare(t)
      if (s === 7 || s === 15) this.snare(t, 0.18)
      this.hat(t, s % 2 === 0 ? 0.55 : 0.3, s === 14)
      const line: Record<number, number> = { 0: 0, 3: 12, 6: 0, 8: 3, 10: 5, 14: 10 }
      if (s in line) this.bass(semis(82.41, line[s] + shift), t, 0.85, this.stepDur * 1.1)
      if ([2, 6, 7, 10, 14].includes(s)) {
        const e9 = [207.65, 293.66, 369.99, 493.88].map((f) => semis(f, shift))
        this.strum(e9, s === 7 ? 0.2 : 0.3, t, 0.006, true)
      }
    }
  }

  /** A short lick that shows off the channel. */
  lick() {
    if (!this.ensure() || !this.ctx) return
    const t = this.ctx.currentTime + 0.03
    const d = this.stepDur
    if (this.genre === 'rock') {
      ;[329.63, 392, 440, 493.88, 440, 392].forEach((f, i) => this.pluck(f, 0.7, t + i * d * 0.8))
      this.strum([82.41, 123.47, 164.81, 246.94], 0.8, t + 6 * d * 0.8, 0.01)
    } else if (this.genre === 'jazz') {
      ;[659.25, 523.25, 440, 392, 329.63].forEach((f, i) => this.pluck(f, 0.55, t + i * d * 1.4 + (i % 2) * d * 0.5))
      this.strum([130.81, 164.81, 196.0, 246.94, 293.66], 0.4, t + 8 * d, 0.03)
    } else {
      ;[0, 2, 3, 6].forEach((k) => this.strum([207.65, 293.66, 369.99, 493.88], 0.6, t + k * d, 0.006, true))
      this.pluck(659.25, 0.6, t + 8 * d)
    }
  }

  /** Konami code reward. */
  shred() {
    if (!this.ensure() || !this.ctx) return
    const t = this.ctx.currentTime + 0.03
    const pent = [0, 3, 5, 7, 10]
    const run: number[] = []
    for (let o = 0; o < 3; o++) pent.forEach((p) => run.push(semis(164.81, p + o * 12)))
    run.forEach((f, i) => this.pluck(f, 0.6, t + i * 0.055, true))
    this.pluck(semis(164.81, 39), 0.8, t + run.length * 0.055)
  }
}

function driveCurve(k: number) {
  const n = 1024
  const curve = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1
    curve[i] = ((1 + k) * x) / (1 + k * Math.abs(x))
  }
  return curve
}

function impulse(ctx: AudioContext, seconds: number) {
  const len = Math.floor(ctx.sampleRate * seconds)
  const buf = ctx.createBuffer(2, len, ctx.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3)
  }
  return buf
}

export const rig = new Rig()
