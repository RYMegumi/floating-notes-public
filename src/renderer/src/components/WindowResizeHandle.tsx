import { useRef, type KeyboardEvent, type PointerEvent } from 'react'
import type { WindowSize } from '@shared/types'

interface WindowResizeHandleProps {
  label: string
  resetHint?: string
  onResize: (size: WindowSize, remember: boolean) => void
  onReset?: () => void
}

interface ResizeDrag extends WindowSize {
  pointerId: number
  x: number
  y: number
  moved: boolean
}

export function WindowResizeHandle({ label, resetHint, onResize, onReset }: WindowResizeHandleProps) {
  const drag = useRef<ResizeDrag | null>(null)

  function startResize(event: PointerEvent<HTMLButtonElement>): void {
    if (event.button !== 0 || drag.current) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = {
      pointerId: event.pointerId,
      x: event.screenX,
      y: event.screenY,
      width: window.innerWidth,
      height: window.innerHeight,
      moved: false
    }
  }

  function resizeFromPointer(event: PointerEvent<HTMLButtonElement>, remember: boolean): void {
    const start = drag.current
    if (!start || start.pointerId !== event.pointerId) return
    if (remember) drag.current = null
    const width = Math.max(1, start.width + event.screenX - start.x)
    const height = Math.max(1, start.height + event.screenY - start.y)
    if (!start.moved && width === start.width && height === start.height) return
    start.moved = true
    onResize({ width, height }, remember)
  }

  function resizeFromKeyboard(event: KeyboardEvent<HTMLButtonElement>): void {
    const step = 12
    const widthDelta = event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0
    const heightDelta = event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0
    if (!widthDelta && !heightDelta) return
    event.preventDefault()
    onResize({
      width: window.innerWidth + widthDelta,
      height: window.innerHeight + heightDelta
    }, true)
  }

  return (
    <button
      type="button"
      className="window-resize-handle"
      aria-label={label}
      title={resetHint ? `${label} · ${resetHint}` : label}
      onPointerDown={startResize}
      onPointerMove={(event) => resizeFromPointer(event, false)}
      onPointerUp={(event) => resizeFromPointer(event, true)}
      onLostPointerCapture={() => { drag.current = null }}
      onKeyDown={resizeFromKeyboard}
      onDoubleClick={onReset}
    >
      <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none">
        <path d="M9.5 18.5C15.5 18.5 18.5 15.5 18.5 9.5" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" />
      </svg>
    </button>
  )
}
