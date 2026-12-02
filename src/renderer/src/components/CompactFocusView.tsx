import { Archive, Target } from 'lucide-react'
import { useRef, type KeyboardEvent, type PointerEvent } from 'react'
import type { Task, WindowSize } from '@shared/types'
import { useI18n } from '../i18n'
import { FocusBanner } from './FocusBanner'
import { PinButton } from './TopBar'

interface CompactFocusViewProps {
  task: Task
  elapsedMs: number
  pinned: boolean
  onTogglePin: () => void
  onExit: () => void
  onArchive: () => void
}

interface ResizeDrag extends WindowSize {
  pointerId: number
  x: number
  y: number
}

export function CompactFocusView({
  task, elapsedMs, pinned, onTogglePin, onExit, onArchive
}: CompactFocusViewProps) {
  const { t } = useI18n()
  const drag = useRef<ResizeDrag | null>(null)

  function startResize(event: PointerEvent<HTMLButtonElement>): void {
    if (event.button !== 0 || drag.current) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = {
      pointerId: event.pointerId,
      x: event.screenX,
      y: event.screenY,
      width: window.innerWidth,
      height: window.innerHeight
    }
  }

  function resizeFromPointer(event: PointerEvent<HTMLButtonElement>, remember: boolean): void {
    const start = drag.current
    if (!start || start.pointerId !== event.pointerId) return
    window.fujian.resizeCompactFocus({
      width: Math.max(1, start.width + event.screenX - start.x),
      height: Math.max(1, start.height + event.screenY - start.y)
    }, remember)
    if (remember) drag.current = null
  }

  function resizeFromKeyboard(event: KeyboardEvent<HTMLButtonElement>): void {
    const step = 12
    const widthDelta = event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0
    const heightDelta = event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0
    if (!widthDelta && !heightDelta) return
    event.preventDefault()
    window.fujian.resizeCompactFocus({
      width: window.innerWidth + widthDelta,
      height: window.innerHeight + heightDelta
    }, true)
  }

  return (
    <>
      <FocusBanner elapsedMs={elapsedMs}>
        <PinButton pinned={pinned} onToggle={onTogglePin} />
      </FocusBanner>
      <article className="task is-expanded compact-focus__card" data-task-id={task.id}>
        <h1 id="focus-task-title" className="task__title" title={task.title}>{task.title}</h1>
        {task.note && (
          <div className="compact-focus__details" tabIndex={0} role="region" aria-labelledby="focus-task-title">
            <p className="task__note">{task.note}</p>
          </div>
        )}
        <div className="task__actions compact-focus__actions">
          <button
            type="button"
            className="text-action focus-action"
            onClick={onExit}
            aria-label={t('退出专注模式')}
          >
            <Target size={13.5} strokeWidth={2} />
            {t('退出专注')}
          </button>
          <button type="button" className="text-action archive-action" onClick={onArchive}>
            <Archive size={13.5} strokeWidth={2} />
            {t('归档')}
          </button>
          <button
            type="button"
            className="compact-focus__resize"
            aria-label={t('调整专注窗口大小')}
            title={t('调整专注窗口大小')}
            onPointerDown={startResize}
            onPointerMove={(event) => resizeFromPointer(event, false)}
            onPointerUp={(event) => resizeFromPointer(event, true)}
            onLostPointerCapture={() => { drag.current = null }}
            onKeyDown={resizeFromKeyboard}
          />
        </div>
      </article>
    </>
  )
}
