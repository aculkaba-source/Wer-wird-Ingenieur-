import { useEffect, useRef, useState } from 'react'
import { dataUrl } from '../data/loader.ts'
import { Cross, ZoomIn, ZoomOut } from './icons.tsx'

/** Zoom levels of the full-screen view, as a share of the screen width. */
const ZOOM_STEPS = [1, 1.5, 2, 3] as const

/**
 * Image of a question (path relative to public/data/images/). White background so sketches work in dark mode.
 * Tapping it opens a full-screen view with zoom, so that tables (e.g. a balance sheet) stay readable on small screens.
 */
export function QuestionImage({ path, className }: { path: string; className?: string }) {
  const [failed, setFailed] = useState(false)
  const [zoomOpen, setZoomOpen] = useState(false)
  const src = dataUrl(`images/${path}`)
  if (failed) {
    return (
      <div className={`rounded-xl border border-dashed border-red-400 p-3 text-sm text-red-600 ${className ?? ''}`}>
        Bild nicht gefunden: {path}
      </div>
    )
  }
  return (
    <div className={`flex justify-center ${className ?? ''}`}>
      <button
        type="button"
        onClick={() => setZoomOpen(true)}
        className="group relative max-w-full cursor-zoom-in rounded-xl focus-visible:ring-2 focus-visible:ring-accent-500 focus-visible:outline-none"
        aria-label="Abbildung vergrößern"
        data-zoomable-image
      >
        <img
          src={src}
          alt="Abbildung zur Frage"
          onError={() => setFailed(true)}
          className="mx-auto block max-h-56 w-auto max-w-full rounded-xl bg-white object-contain p-2 sm:max-h-64"
        />
        <span className="pointer-events-none absolute right-1.5 bottom-1.5 flex items-center gap-1 rounded-full bg-slate-900/75 px-2 py-1 text-xs font-medium text-white shadow group-hover:bg-slate-900/90">
          <ZoomIn size={14} />
          Vergrößern
        </span>
      </button>
      {zoomOpen && <ImageZoom src={src} onClose={() => setZoomOpen(false)} />}
    </div>
  )
}

/** Full-screen view of an image with zoom buttons; the image can be scrolled in both directions. */
function ImageZoom({ src, onClose }: { src: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [step, setStep] = useState(0)
  const last = ZOOM_STEPS.length - 1
  const zoom = ZOOM_STEPS[step]

  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
    // keep the page behind the view from scrolling on iOS
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = overflow
    }
  }, [])

  const roundBtn =
    'flex h-12 w-12 items-center justify-center rounded-full border border-white/30 text-white hover:bg-white/10 disabled:opacity-35'
  return (
    <dialog
      ref={ref}
      aria-label="Abbildung vergrößert"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-slate-950 p-0 text-white backdrop:bg-black/80"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-3 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              className={roundBtn}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0}
              aria-label="Verkleinern"
            >
              <ZoomOut size={22} />
            </button>
            <span className="w-14 text-center text-sm font-semibold tabular-nums" aria-live="polite">
              {Math.round(zoom * 100)} %
            </span>
            <button
              type="button"
              className={roundBtn}
              onClick={() => setStep((s) => Math.min(last, s + 1))}
              disabled={step === last}
              aria-label="Vergrößern"
            >
              <ZoomIn size={22} />
            </button>
          </div>
          <button
            type="button"
            className="flex h-12 items-center gap-2 rounded-full bg-white px-4 font-semibold text-slate-900 hover:bg-slate-200"
            onClick={onClose}
            autoFocus
          >
            <Cross size={18} />
            Schließen
          </button>
        </div>
        <div
          className="min-h-0 flex-1 touch-manipulation overflow-auto px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
          data-zoom-scroller
        >
          <img
            src={src}
            alt="Abbildung zur Frage, vergrößert"
            onDoubleClick={() => setStep((s) => (s === 0 ? 2 : 0))}
            style={{ width: `${zoom * 100}%` }}
            className={`block h-auto max-w-none rounded-lg bg-white p-2 ${zoom === 1 ? 'mx-auto' : ''}`}
          />
        </div>
        <p className="px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-center text-xs text-slate-400">
          Mit + und − zoomen, dann wischen, um den Ausschnitt zu verschieben.
        </p>
      </div>
    </dialog>
  )
}
