import { useEffect, useRef, type ReactNode } from 'react'

interface ConfirmDialogProps {
  open: boolean
  title: string
  children?: ReactNode
  confirmLabel: string
  cancelLabel?: string
  onConfirm: () => void
  onCancel: () => void
  /** dark show look for the Millionär mode, red confirm button for what cannot be undone */
  variant?: 'default' | 'show' | 'danger'
}

export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel = 'Abbrechen',
  onConfirm,
  onCancel,
  variant = 'default',
}: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  const show = variant === 'show'
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        onCancel()
      }}
      onClick={(e) => e.target === ref.current && onCancel()}
      className={`m-auto w-[min(26rem,calc(100vw-2rem))] rounded-2xl p-0 shadow-2xl backdrop:bg-black/60 ${
        show
          ? 'border border-show-line/60 bg-show-navy text-white'
          : 'bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100'
      }`}
    >
      <div className="p-6">
        <h2 className="text-lg font-bold">{title}</h2>
        {children && (
          <div className={`mt-2 ${show ? 'text-indigo-100' : 'text-slate-600 dark:text-slate-300'}`}>{children}</div>
        )}
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            className={show ? 'btn border border-white/30 text-white hover:bg-white/10' : 'btn-secondary'}
            onClick={onCancel}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={
              show
                ? 'btn bg-show-gold text-slate-950 hover:brightness-110'
                : variant === 'danger'
                  ? 'btn bg-red-600 text-white hover:bg-red-700 dark:bg-red-500 dark:hover:bg-red-400'
                  : 'btn-primary'
            }
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  )
}
