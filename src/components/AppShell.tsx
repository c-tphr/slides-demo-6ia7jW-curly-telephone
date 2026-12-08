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

export function SkipLink() {
  return (
    <a
      className="skip-link"
      href="#main-content"
      onClick={(event) => {
        event.preventDefault()
        document.getElementById('main-content')?.focus()
      }}
    >
      Skip to content
    </a>
  )
}

export function LanguagePair() {
  return (
    <div className="language-pair" aria-label="Chinese to English">
      <Icon name="translate" size={16} />
      <span>Chinese</span>
      <Icon name="arrow" size={13} />
      <span>English</span>
    </div>
  )
}

const toolsByProduct = {
  Slides: {
    library: 'Go to deck library',
    open: 'Open a presentation',
    review: 'Review source slides',
    icon: 'deck',
  },
  Sheets: {
    library: 'Go to workbook library',
    open: 'Open a workbook',
    review: 'Review source sheets',
    icon: 'sheet',
  },
  Docs: {
    library: 'Go to document library',
    open: 'Open a document',
    review: 'Review source pages',
    icon: 'file',
  },
} as const

export function AppShell({
  product = 'Slides',
  onHome,
  stage,
  hasDeck,
  hasTranslation,
  goLibrary,
  goImport,
  goTriage,
  goEditor,
  openGuide,
}: {
  product?: keyof typeof toolsByProduct
  onHome?: () => void
  stage: Stage
  hasDeck: boolean
  hasTranslation: boolean
  goLibrary: () => void
  goImport: () => void
  goTriage: () => void
  goEditor: () => void
  openGuide: () => void
}) {
  const tools = toolsByProduct[product]
  return (
    <>
      <header className="app-header">
        <button className="brand" aria-label="Workbench home" onClick={onHome ?? goLibrary}>
          <SlidesMark />
          <span>
            Workbench <strong>{product}</strong>
          </span>
        </button>
        <LanguagePair />
        <button className="mobile-guide" aria-label="Workflow guide" onClick={openGuide}>
          <Icon name="book" size={17} />
        </button>
      </header>
      <nav className="app-rail" aria-label="Main navigation">
        <RailButton
          label={tools.library}
          icon="grid"
          active={stage === 'library'}
          onClick={goLibrary}
        />
        <RailButton label={tools.open} icon="upload" onClick={goImport} />
        {hasDeck && (
          <div className="rail-deck-tools">
            <RailButton
              label={tools.review}
              icon={tools.icon}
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
