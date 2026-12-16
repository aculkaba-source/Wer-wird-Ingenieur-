import { describe, expect, it, vi } from 'vitest'
import { isSoundEnabled, playSound, setSoundEnabled, SOUND_PATTERNS, soundLength, subscribeSound } from './sound.ts'

describe('sound patterns', () => {
  it('only contains audible, short and quiet notes', () => {
    for (const [name, notes] of Object.entries(SOUND_PATTERNS)) {
      expect(notes.length, name).toBeGreaterThan(0)
      for (const n of notes) {
        expect(n.freq).toBeGreaterThan(100)
        expect(n.freq).toBeLessThan(5000)
        expect(n.dur).toBeGreaterThan(0)
        expect(n.at).toBeGreaterThanOrEqual(0)
        expect(n.gain).toBeGreaterThan(0)
        expect(n.gain).toBeLessThanOrEqual(1)
      }
    }
  })

  it('keeps every sound below 1.5 seconds', () => {
    for (const name of Object.keys(SOUND_PATTERNS) as (keyof typeof SOUND_PATTERNS)[]) {
      expect(soundLength(name)).toBeLessThan(1.5)
    }
  })
})

describe('sound setting', () => {
  it('is off by default', () => {
    expect(isSoundEnabled()).toBe(false)
  })

  it('notifies listeners and plays nothing without Web Audio', () => {
    const listener = vi.fn()
    const unsubscribe = subscribeSound(listener)
    setSoundEnabled(true)
    expect(isSoundEnabled()).toBe(true)
    expect(listener).toHaveBeenCalledTimes(1)
    expect(() => playSound('right')).not.toThrow()
    unsubscribe()
    setSoundEnabled(false)
    expect(listener).toHaveBeenCalledTimes(1)
    expect(isSoundEnabled()).toBe(false)
  })
})
