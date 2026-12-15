/** A short burst of confetti for big moments (the million, a new record, a new badge). */

const COLORS = ['#4f46e5', '#818cf8', '#f6b73c', '#10b981', '#f472b6', '#38bdf8']
const DURATION_MS = 2600

interface Piece {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  color: string
  angle: number
  spin: number
  wobble: number
}

export function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
}

let running = false

export function celebrate(amount = 140): void {
  if (typeof document === 'undefined' || prefersReducedMotion() || running) return
  const canvas = document.createElement('canvas')
  const g = canvas.getContext('2d')
  if (!g) return
  running = true
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const w = window.innerWidth
  const h = window.innerHeight
  canvas.width = w * dpr
  canvas.height = h * dpr
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.cssText = `position:fixed;inset:0;width:${w}px;height:${h}px;pointer-events:none;z-index:60`
  document.body.appendChild(canvas)
  g.scale(dpr, dpr)

  // two cannons in the lower corners shooting towards the middle
  const pieces: Piece[] = Array.from({ length: amount }, (_, i) => {
    const left = i % 2 === 0
    const speed = 9 + Math.random() * 9
    const angle = (left ? -60 : -120) * (Math.PI / 180) + (Math.random() - 0.5) * 0.7
    return {
      x: left ? 0 : w,
      y: h * 0.85,
      vx: Math.cos(angle) * speed * (w / 900 + 0.5),
      vy: Math.sin(angle) * speed * 1.4,
      size: 6 + Math.random() * 6,
      color: COLORS[i % COLORS.length],
      angle: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.3,
      wobble: Math.random() * Math.PI * 2,
    }
  })

  const start = performance.now()
  let last = start
  const frame = (now: number) => {
    const dt = Math.min((now - last) / 16.7, 3)
    last = now
    const elapsed = now - start
    g.clearRect(0, 0, w, h)
    g.globalAlpha = elapsed > DURATION_MS - 600 ? Math.max(0, (DURATION_MS - elapsed) / 600) : 1
    for (const p of pieces) {
      p.vy += 0.35 * dt
      p.vx *= 0.985
      p.vy *= 0.985
      p.wobble += 0.15 * dt
      p.x += (p.vx + Math.sin(p.wobble)) * dt
      p.y += p.vy * dt
      p.angle += p.spin * dt
      g.save()
      g.translate(p.x, p.y)
      g.rotate(p.angle)
      g.fillStyle = p.color
      g.fillRect(-p.size / 2, -p.size / 4, p.size, (p.size / 2) * Math.abs(Math.cos(p.wobble)) + 1)
      g.restore()
    }
    if (elapsed < DURATION_MS) requestAnimationFrame(frame)
    else {
      canvas.remove()
      running = false
    }
  }
  requestAnimationFrame(frame)
}
