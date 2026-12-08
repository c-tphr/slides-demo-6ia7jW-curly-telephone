import { Icon } from './Icon'
import type { SaveStatus } from '../useDraftSave'

const saveLabels: Record<SaveStatus, string> = {
  pending: 'Saving changes…',
  saved: 'Saved in this browser',
  failed: 'Changes pending',
  conflict: 'Unsaved · Updated in another tab',
}

export function SaveIndicator({
  saveStatus,
  retrySave,
}: {
  saveStatus: SaveStatus
  retrySave: () => void
}) {
  return (
    <span className={'status-pill save-status ' + saveStatus}>
      <Icon
        name={saveStatus === 'saved' ? 'check' : saveStatus === 'pending' ? 'sync' : 'warn'}
        size={14}
      />
      <span
        role="status"
        title={
          saveStatus === 'conflict'
            ? 'Export your edits before refreshing to open the newer draft.'
            : undefined
        }
      >
        {saveLabels[saveStatus]}
      </span>
      {saveStatus === 'failed' && (
        <button className="text-button" onClick={retrySave}>
          Retry save
        </button>
      )}
    </span>
  )
}
