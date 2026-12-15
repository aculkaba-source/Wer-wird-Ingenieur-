import { useState } from 'react'
import { dataUrl } from '../data/loader.ts'

/** Image of a question (path relative to public/data/images/). White background so sketches work in dark mode. */
export function QuestionImage({ path, className }: { path: string; className?: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) {
    return (
      <div className={`rounded-xl border border-dashed border-red-400 p-3 text-sm text-red-600 ${className ?? ''}`}>
        Bild nicht gefunden: {path}
      </div>
    )
  }
  return (
    <img
      src={dataUrl(`images/${path}`)}
      alt="Abbildung zur Frage"
      onError={() => setFailed(true)}
      className={`mx-auto max-h-56 w-auto max-w-full rounded-xl bg-white object-contain p-2 sm:max-h-64 ${className ?? ''}`}
    />
  )
}
