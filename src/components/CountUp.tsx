import { useEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from '../lib/confetti.ts'

const PREFIX = 'wer-wird-ingenieur:seen:'

function readSeen(key: string): number | null {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    return raw === null ? null : Number(raw)
  } catch {
    return null
  }
}

function writeSeen(key: string, value: number) {
  try {
    localStorage.setItem(PREFIX + key, String(value))
  } catch {
    // no storage: next time the number simply appears without counting
  }
}

/**
 * A number that counts up from the value shown last time (remembered per key), e.g. the konto
 * after a round. Without a remembered value, or with reduced motion, it appears directly.
 */
export function CountUp({
  value,
  memoryKey,
  format,
}: {
  value: number
  memoryKey: string
  format: (n: number) => string
}) {
  const [shown, setShown] = useState(() => {
    const seen = readSeen(memoryKey)
    return seen !== null && Number.isFinite(seen) && seen < value && !prefersReducedMotion() ? seen : value
  })
  const shownRef = useRef(shown)

  useEffect(() => {
    writeSeen(memoryKey, value)
    const from = shownRef.current
    const duration = from === value || prefersReducedMotion() ? 0 : 1100
    const start = performance.now()
    let raf = requestAnimationFrame(function step(now) {
      const t = duration === 0 ? 1 : Math.min(1, (now - start) / duration)
      const eased = 1 - (1 - t) ** 3
      const v = t === 1 ? value : Math.round(from + (value - from) * eased)
      shownRef.current = v
      setShown(v)
      if (t < 1) raf = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(raf)
  }, [value, memoryKey])

  return <>{format(shown)}</>
}
