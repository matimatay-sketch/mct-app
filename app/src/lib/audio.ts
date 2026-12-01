/**
 * Lyde genereret direkte i browseren (Web Audio) – ingen lydfiler, ingen ophavsret.
 */

export type SoundId = 'clock' | 'knock' | 'hiss' | 'birds'

export const SOUNDS: { id: SoundId; name: string; where: string; pan: number; gain: number }[] = [
  { id: 'clock', name: 'Tikkene', where: 'til venstre', pan: -0.85, gain: 0.5 },
  { id: 'knock', name: 'Banken', where: 'til højre', pan: 0.85, gain: 0.7 },
  { id: 'hiss', name: 'Susen', where: 'foran dig', pan: 0, gain: 0.18 },
  { id: 'birds', name: 'Kvidren', where: 'langt væk', pan: 0.35, gain: 0.12 },
]

function makeBuffer(ctx: AudioContext, seconds: number, fn: (t: number, ch: number) => number): AudioBuffer {
  const sr = ctx.sampleRate
  const buf = ctx.createBuffer(1, Math.floor(seconds * sr), sr)
  const d = buf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = fn(i / sr, 0)
  return buf
}

const noise = () => Math.random() * 2 - 1

function clockBuffer(ctx: AudioContext) {
  // "tik – tak" hvert sekund
  return makeBuffer(ctx, 2, (t) => {
    const local = t % 1
    const f = t < 1 ? 2100 : 1700
    return noise() * Math.exp(-local / 0.002) * 0.5 + Math.sin(2 * Math.PI * f * local) * Math.exp(-local / 0.012) * 0.5
  })
}

function knockBuffer(ctx: AudioContext) {
  // to bløde bank, så pause
  const hit = (t: number) =>
    t < 0 ? 0 : Math.sin(2 * Math.PI * (120 + 80 * Math.exp(-t / 0.02)) * t) * Math.exp(-t / 0.07) + noise() * Math.exp(-t / 0.004) * 0.3
  return makeBuffer(ctx, 3.2, (t) => hit(t) + hit(t - 0.32) * 0.85)
}

function hissBuffer(ctx: AudioContext) {
  // rosa-agtig støj (Paul Kellets filter)
  let b0 = 0, b1 = 0, b2 = 0
  return makeBuffer(ctx, 6, () => {
    const w = noise()
    b0 = 0.99765 * b0 + w * 0.099046
    b1 = 0.963 * b1 + w * 0.2965164
    b2 = 0.57 * b2 + w * 1.0526913
    return (b0 + b1 + b2 + w * 0.1848) * 0.2
  })
}

function birdsBuffer(ctx: AudioContext) {
  // små kvidder spredt over 7 sekunder
  const chirps: { at: number; f0: number; f1: number; len: number }[] = []
  for (const at of [0.4, 0.55, 0.7, 2.9, 3.05, 5.1, 5.22, 5.34, 5.46]) {
    chirps.push({ at, f0: 2600 + Math.random() * 600, f1: 3800 + Math.random() * 900, len: 0.07 + Math.random() * 0.03 })
  }
  return makeBuffer(ctx, 7, (t) => {
    let s = 0
    for (const c of chirps) {
      const u = t - c.at
      if (u < 0 || u > c.len) continue
      const p = u / c.len
      const phase = 2 * Math.PI * (c.f0 * u + ((c.f1 - c.f0) * u * p) / 2)
      s += Math.sin(phase) * Math.sin(Math.PI * p)
    }
    return s * 0.6
  })
}

export class SoundEngine {
  ctx: AudioContext
  private master: GainNode
  private bed: GainNode
  private sources: AudioBufferSourceNode[] = []

  constructor() {
    this.ctx = new AudioContext()
    this.master = this.ctx.createGain()
    this.master.connect(this.ctx.destination)
    this.bed = this.ctx.createGain()
    this.bed.gain.value = 0
    this.bed.connect(this.master)
  }

  /** Skal kaldes fra et klik (iOS kræver det). */
  async unlock() {
    if (this.ctx.state !== 'running') await this.ctx.resume()
  }

  setVolume(v: number) {
    this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05)
  }

  /** Start alle baggrundslyde samtidigt med blød indtoning. */
  startBed() {
    this.stopBed(0)
    const makers: Record<SoundId, (c: AudioContext) => AudioBuffer> = {
      clock: clockBuffer,
      knock: knockBuffer,
      hiss: hissBuffer,
      birds: birdsBuffer,
    }
    for (const s of SOUNDS) {
      const src = this.ctx.createBufferSource()
      src.buffer = makers[s.id](this.ctx)
      src.loop = true
      let node: AudioNode = src
      if (s.id === 'hiss' || s.id === 'birds') {
        const lp = this.ctx.createBiquadFilter()
        lp.type = 'lowpass'
        lp.frequency.value = s.id === 'hiss' ? 1400 : 5000
        node.connect(lp)
        node = lp
      }
      const g = this.ctx.createGain()
      g.gain.value = s.gain
      const pan = this.ctx.createStereoPanner()
      pan.pan.value = s.pan
      node.connect(g).connect(pan).connect(this.bed)
      src.start(this.ctx.currentTime + Math.random() * 0.5)
      this.sources.push(src)
    }
    this.bed.gain.cancelScheduledValues(this.ctx.currentTime)
    this.bed.gain.setValueAtTime(0, this.ctx.currentTime)
    this.bed.gain.linearRampToValueAtTime(1, this.ctx.currentTime + 3)
  }

  /** Dæmp baggrunden, mens stemmen taler. */
  duck(on: boolean) {
    if (!this.sources.length) return
    this.bed.gain.setTargetAtTime(on ? 0.45 : 1, this.ctx.currentTime, 0.2)
  }

  stopBed(fade = 2) {
    const now = this.ctx.currentTime
    this.bed.gain.cancelScheduledValues(now)
    this.bed.gain.setTargetAtTime(0, now, Math.max(0.01, fade / 4))
    for (const s of this.sources) {
      try {
        s.stop(now + fade)
      } catch {
        /* allerede stoppet */
      }
    }
    this.sources = []
  }

  /** Blød klokke */
  bell() {
    const now = this.ctx.currentTime
    for (const [ratio, amp, decay] of [
      [1, 0.35, 4.5],
      [2.76, 0.12, 2.5],
      [5.4, 0.06, 1.2],
    ]) {
      const o = this.ctx.createOscillator()
      o.frequency.value = 392 * ratio
      const g = this.ctx.createGain()
      g.gain.setValueAtTime(0, now)
      g.gain.linearRampToValueAtTime(amp, now + 0.01)
      g.gain.exponentialRampToValueAtTime(0.0001, now + decay)
      o.connect(g).connect(this.master)
      o.start(now)
      o.stop(now + decay + 0.1)
    }
  }

  async suspend() {
    await this.ctx.suspend()
  }

  async close() {
    this.stopBed(0)
    await this.ctx.close()
  }
}
