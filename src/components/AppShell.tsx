import { SlidesMark } from './Art'
import { Icon, type IconName } from './Icon'

export type Stage = 'library' | 'triage' | 'workspace'

function RailButton({
  label,
  icon,
  active,
  onClick,
}: {
  label: string
  icon: IconName
  active?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-current={active ? 'page' : undefined}
      onClick={onClick}
    >
      <Icon name={icon} size={19} />
      <span className="rail-tooltip" aria-hidden="true">
        {label}
      </span>
    </button>
  )
}

export function AppShell({
  stage,
  hasDeck,
  hasTranslation,
  goLibrary,
  goImport,
  goTriage,
  goEditor,
  openGuide,
}: {
  stage: Stage
  hasDeck: boolean
  hasTranslation: boolean
  goLibrary: () => void
  goImport: () => void
  goTriage: () => void
  goEditor: () => void
  openGuide: () => void
}) {
  return (
    <>
      <header className="app-header">
        <button className="brand" aria-label="Workbench Slides deck library" onClick={goLibrary}>
          <SlidesMark />
          <span>
            Workbench <strong>Slides</strong>
          </span>
        </button>
        <div className="language-pair" aria-label="Chinese to English">
          <Icon name="translate" size={16} />
          <span>Chinese</span>
          <Icon name="arrow" size={13} />
          <span>English</span>
        </div>
        <button className="mobile-guide" aria-label="Workflow guide" onClick={openGuide}>
          <Icon name="book" size={17} />
        </button>
      </header>
      <nav className="app-rail" aria-label="Main navigation">
        <RailButton
          label="Go to deck library"
          icon="grid"
          active={stage === 'library'}
          onClick={goLibrary}
        />
        <RailButton label="Open a presentation" icon="upload" onClick={goImport} />
        {hasDeck && (
          <div className="rail-deck-tools">
            <RailButton
              label="Review source slides"
              icon="deck"
              active={stage === 'triage'}
              onClick={goTriage}
            />
            {hasTranslation && (
              <RailButton
                label="Open translation workspace"
                icon="layout"
                active={stage === 'workspace'}
                onClick={goEditor}
              />
            )}
          </div>
        )}
        <div className="rail-help">
          <RailButton label="Workflow guide" icon="book" onClick={openGuide} />
        </div>
      </nav>
    </>
  )
}
