import { useLayoutEffect, useRef } from 'react'

export function Editable({
  value,
  label,
  reviewId,
  edited,
  onStart,
  onInput,
  onFinish,
  onCancel,
}: {
  value: string
  label: string
  reviewId: string
  edited?: boolean
  onStart: () => void
  onInput: (v: string) => void
  onFinish: (before: string, after: string) => void
  onCancel?: (before: string) => void
}) {
  const node = useRef<HTMLDivElement>(null),
    before = useRef(value),
    cancelled = useRef(false)
  useLayoutEffect(() => {
    if (node.current && node.current.innerText !== value) node.current.textContent = value
  }, [value])
  return (
    <div
      ref={node}
      data-review-id={reviewId}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      role="textbox"
      aria-label={label}
      className={'sheet-editable' + (edited ? ' is-edited' : '')}
      title={edited ? 'Edited' : ''}
      onFocus={() => {
        before.current = value
        cancelled.current = false
        onStart()
      }}
      onInput={(e) => onInput(e.currentTarget.innerText)}
      onBlur={(e) => {
        if (!cancelled.current) onFinish(before.current, e.currentTarget.innerText)
      }}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault()
          e.currentTarget.blur()
        }
        if (e.key === 'Escape') {
          e.preventDefault()
          cancelled.current = true
          if (onCancel) onCancel(before.current)
          else onInput(before.current)
          e.currentTarget.blur()
        }
      }}
    />
  )
}
