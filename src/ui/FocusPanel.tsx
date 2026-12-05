import { useEffect, useRef, type KeyboardEvent } from 'react'
import type { FocusState } from '../types'
import { ArrowIcon, ChevronLeft, ChevronRight, CloseIcon } from './Icons'

interface FocusPanelProps {
  focus: FocusState
  total: number
  onClose: () => void
  onPrev: () => void
  onNext: () => void
}

export function FocusPanel({ focus, total, onClose, onPrev, onNext }: FocusPanelProps) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const openedAt = useRef(performance.now())
  const { photo } = focus

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true })
  }, [])

  // The click that opened the photograph can still be delivered to this
  // freshly mounted overlay once React commits. Swallow that first beat so the
  // photograph does not close the instant it appears.
  const settle = (action: () => void) => {
    if (performance.now() - openedAt.current < 450) return
    action()
  }

  // Keep Tab inside the open dialog so keyboard focus cannot reach the chrome
  // behind the photograph.
  const trapFocus = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Tab') return
    const items = [...event.currentTarget.querySelectorAll<HTMLElement>('button:not([tabindex="-1"]), a[href]')]
    if (!items.length) return
    const first = items[0]
    const last = items[items.length - 1]
    const active = document.activeElement
    if (event.shiftKey && (active === first || active === event.currentTarget)) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && active === last) {
      event.preventDefault()
      first.focus()
    }
  }

  const frameNumber = String(focus.photoIndex + 1).padStart(3, '0')
  const countNumber = String(total).padStart(3, '0')

  return (
    <div
      className={`focus-ui ${focus.closing ? 'is-closing' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={`${photo.title} by ${photo.author}`}
      onKeyDown={trapFocus}
    >
      <button
        type="button"
        className="focus-scrim"
        aria-label="Close photograph"
        onPointerDown={() => settle(onClose)}
        tabIndex={-1}
      />

      <div className="focus-topline">
        <span>Viewing</span>
        <span className="focus-topline-line" />
        <span>{photo.collection}</span>
      </div>

      <button
        ref={closeRef}
        type="button"
        className="focus-close"
        onClick={() => settle(onClose)}
        aria-label="Close photograph"
      >
        <CloseIcon size={17} />
        <span>Close</span>
      </button>

      <button
        type="button"
        className="focus-nav focus-nav--prev"
        onClick={() => settle(onPrev)}
        aria-label="Previous photograph"
      >
        <ChevronLeft size={24} />
      </button>
      <button
        type="button"
        className="focus-nav focus-nav--next"
        onClick={() => settle(onNext)}
        aria-label="Next photograph"
      >
        <ChevronRight size={24} />
      </button>

      <div className="focus-shade" aria-hidden="true" />

      <section className="focus-info" key={photo.id}>
        <div className="focus-index">
          <span>{frameNumber}</span>
          <span className="focus-index-rule" />
          <span>{countNumber}</span>
        </div>
        <h2 className="focus-title">{photo.title}</h2>
        <p className="focus-author">
          Photograph by {photo.author}
        </p>
        <div className="focus-meta">
          <span>{photo.collection}</span>
          <span className="meta-dot" />
          <span>
            {photo.width} × {photo.height}
          </span>
          <span className="meta-dot" />
          <a href={photo.source} target="_blank" rel="noreferrer" className="focus-source">
            Source <ArrowIcon size={11} />
          </a>
        </div>
        <div className="focus-palette" aria-hidden="true">
          {photo.palette.slice(0, 5).map((color, index) => (
            <span key={`${color}-${index}`} style={{ backgroundColor: color }} />
          ))}
        </div>
      </section>

      <div className="focus-foot">
        <span>← → navigate</span>
        <span>Esc to close</span>
      </div>
    </div>
  )
}
