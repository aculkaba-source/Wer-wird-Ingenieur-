/**
 * Own, subtle sounds, synthesised with the Web Audio API (no audio files, nothing taken from the TV show).
 * Off by default; the setting is stored per device because sound on the iPad does not mean sound on the iPhone.
 */

export type SoundName = 'lock' | 'right' | 'wrong' | 'joker' | 'win' | 'badge'

export interface Note {
  /** frequency in Hz */
  freq: number
  /** start in seconds after the sound begins */
  at: number
  /** length in seconds */
  dur: number
  wave: OscillatorType
  /** 0…1 relative to the master volume */
  gain: number
  /** optional end frequency for a short glide */
  to?: number
}

// equal temperament, A4 = 440 Hz
const C5 = 523.25
const E5 = 659.25
const G5 = 783.99
const C6 = 1046.5
const E6 = 1318.51
const B6 = 1975.53

export const SOUND_PATTERNS: Record<SoundName, Note[]> = {
  // a soft "tock" when an answer is logged in
  lock: [
    { freq: 330, at: 0, dur: 0.12, wave: 'triangle', gain: 0.8 },
    { freq: 247, at: 0.1, dur: 0.18, wave: 'triangle', gain: 0.6 },
  ],
  // rising major triad
  right: [
    { freq: C5, at: 0, dur: 0.16, wave: 'sine', gain: 0.7 },
    { freq: E5, at: 0.09, dur: 0.16, wave: 'sine', gain: 0.7 },
    { freq: G5, at: 0.18, dur: 0.3, wave: 'sine', gain: 0.8 },
  ],
  // two falling, slightly dull tones
  wrong: [
    { freq: 311, at: 0, dur: 0.22, wave: 'triangle', gain: 0.8 },
    { freq: 233, at: 0.2, dur: 0.38, wave: 'triangle', gain: 0.8 },
  ],
  // short upward glide
  joker: [{ freq: 520, to: 1040, at: 0, dur: 0.18, wave: 'sine', gain: 0.6 }],
  // arpeggio up to the octave plus a held chord
  win: [
    { freq: C5, at: 0, dur: 0.14, wave: 'triangle', gain: 0.6 },
    { freq: E5, at: 0.12, dur: 0.14, wave: 'triangle', gain: 0.6 },
    { freq: G5, at: 0.24, dur: 0.14, wave: 'triangle', gain: 0.6 },
    { freq: C6, at: 0.36, dur: 0.7, wave: 'triangle', gain: 0.7 },
    { freq: E5, at: 0.36, dur: 0.7, wave: 'sine', gain: 0.4 },
    { freq: G5, at: 0.36, dur: 0.7, wave: 'sine', gain: 0.4 },
  ],
  // two high sparkles
  badge: [
    { freq: E6, at: 0, dur: 0.12, wave: 'sine', gain: 0.45 },
    { freq: B6, at: 0.1, dur: 0.22, wave: 'sine', gain: 0.4 },
  ],
}

const STORAGE_KEY = 'wer-wird-ingenieur:sound'
const MASTER_GAIN = 0.22

function readEnabled(): boolean {
  try {
    return globalThis.localStorage?.getItem(STORAGE_KEY) === 'on'
  } catch {
    return false
  }
}

let enabled = readEnabled()
const listeners = new Set<() => void>()

export function isSoundEnabled(): boolean {
  return enabled
}

export function setSoundEnabled(value: boolean): void {
  enabled = value
  try {
    localStorage.setItem(STORAGE_KEY, value ? 'on' : 'off')
  } catch {
    // private mode without storage: the setting lasts until the page is closed
  }
  if (value) unlockAudio()
  listeners.forEach((l) => l())
}

/** For useSyncExternalStore. */
export function subscribeSound(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

let ctx: AudioContext | null = null

function audioContext(): AudioContext | null {
  if (ctx) return ctx
  const Ctor =
    globalThis.AudioContext ??
    (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  try {
    ctx = new Ctor()
  } catch {
    return null
  }
  return ctx
}

/** Safari only plays sound after a tap: resume the audio context inside one. */
export function unlockAudio(): void {
  if (!enabled) return
  const c = audioContext()
  if (c && c.state !== 'running') void c.resume().catch(() => {})
}

export function playSound(name: SoundName): void {
  if (!enabled) return
  const c = audioContext()
  if (!c) return
  if (c.state !== 'running') void c.resume().catch(() => {})
  const start = c.currentTime + 0.02
  const master = c.createGain()
  master.gain.value = MASTER_GAIN
  master.connect(c.destination)
  for (const note of SOUND_PATTERNS[name]) {
    const osc = c.createOscillator()
    const env = c.createGain()
    const t0 = start + note.at
    const t1 = t0 + note.dur
    osc.type = note.wave
    osc.frequency.setValueAtTime(note.freq, t0)
    if (note.to) osc.frequency.exponentialRampToValueAtTime(note.to, t1)
    // short attack, exponential release: no clicks
    env.gain.setValueAtTime(0.0001, t0)
    env.gain.exponentialRampToValueAtTime(note.gain, t0 + 0.012)
    env.gain.exponentialRampToValueAtTime(0.0001, t1)
    osc.connect(env)
    env.connect(master)
    osc.start(t0)
    osc.stop(t1 + 0.05)
  }
}

/** Duration of a sound in seconds (for tests and to avoid overlaps). */
export function soundLength(name: SoundName): number {
  return Math.max(...SOUND_PATTERNS[name].map((n) => n.at + n.dur))
}

if (typeof document !== 'undefined') {
  // the first tap after the app starts unlocks audio on iPad and iPhone
  const unlock = () => unlockAudio()
  document.addEventListener('pointerdown', unlock, { capture: true, passive: true })
  document.addEventListener('keydown', unlock, { capture: true })
}
