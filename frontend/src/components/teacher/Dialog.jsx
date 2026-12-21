import { useEffect, useRef } from 'react'
import { Icon } from '../ui'

// Native <dialog> shown with showModal(): the page behind is inert, Esc closes it and the browser
// returns focus to the button that opened it. `side` renders a right-hand drawer, otherwise a centred box.
// The element marked `data-autofocus` gets focus on open.
export default function Dialog({ open, onClose, title, side = false, children, labelId }) {
  const ref = useRef(null)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      d.showModal()
      d.querySelector('[data-autofocus]')?.focus()
    }
    if (!open && d.open) d.close()
  }, [open])

  // Lock page scroll while open.
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [open])

  const shape = side
    ? 'm-0 ml-auto h-dvh max-h-none w-full max-w-xl rounded-none sm:rounded-l-2xl'
    : 'm-auto w-[calc(100%-2rem)] max-w-md rounded-2xl'

  return (
    <dialog ref={ref} aria-labelledby={labelId}
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onClose={() => { if (open) onClose() }}
      onClick={(e) => { if (!side && e.target === ref.current) onClose() }}
      className={`${shape} border-0 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/45 backdrop:backdrop-blur-[2px]`}>
      {open && (
        <div className={`flex flex-col ${side ? 'h-full' : ''}`}>
          <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <h2 id={labelId} className="font-display text-lg font-semibold text-slate-900">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Close"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
              <Icon name="close" />
            </button>
          </header>
          {children}
        </div>
      )}
    </dialog>
  )
}
