import { Archive, Target } from 'lucide-react'
import type { Task } from '@shared/types'
import { useI18n } from '../i18n'
import { FocusBanner } from './FocusBanner'
import { PinButton } from './TopBar'
import { WindowResizeHandle } from './WindowResizeHandle'

interface CompactFocusViewProps {
  task: Task
  elapsedMs: number
  pinned: boolean
  onTogglePin: () => void
  onExit: () => void
  onArchive: () => void
}

export function CompactFocusView({
  task, elapsedMs, pinned, onTogglePin, onExit, onArchive
}: CompactFocusViewProps) {
  const { t } = useI18n()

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
          <WindowResizeHandle
            label={t('调整专注窗口大小')}
            onResize={(size, remember) => window.fujian.resizeWindowManually('focus', size, remember)}
          />
        </div>
      </article>
    </>
  )
}
