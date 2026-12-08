import { useLayoutEffect, useRef } from 'react'
import type { Issue } from './qa'
import type { Boundary } from './services'

export function caretOffset(el: HTMLElement) {
  const sel = window.getSelection()
  if (!sel?.rangeCount || !sel.focusNode || !el.contains(sel.focusNode)) return -1
  const range = document.createRange()
  range.selectNodeContents(el)
  range.setEnd(sel.focusNode, sel.focusOffset)
  return range.toString().length
}
export function placeCaret(el: HTMLElement, offset: number) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  let text = walker.nextNode(),
    left = Math.max(0, offset)
  while (text && left > (text.textContent?.length ?? 0)) {
    left -= text.textContent?.length ?? 0
    text = walker.nextNode()
  }
  const range = document.createRange()
  if (text) range.setStart(text, left)
  else {
    range.selectNodeContents(el)
    range.collapse(false)
  }
  range.collapse(true)
  const sel = window.getSelection()
  sel?.removeAllRanges()
  sel?.addRange(range)
}
export function Inline({
  id,
  value,
  label,
  classes = '',
  issues = [],
  onStart,
  onInput,
  onFinish,
  onCancel,
  onBoundary,
  onIssue,
  canMergeLeft = false,
}: {
  id: string
  value: string
  label: string
  classes?: string
  issues?: Issue[]
  onStart: () => void
  onInput: (text: string) => void
  onFinish: (before: string, after: string) => void
  onCancel: () => void
  canMergeLeft?: boolean
  onBoundary?: (operation: Boundary, offset: number) => void
  onIssue?: (id: string) => void
}) {
  const ref = useRef<HTMLSpanElement>(null),
    before = useRef(value),
    cancel = useRef(false),
    lastPaint = useRef('')
  const paint = JSON.stringify(
    issues.filter((a) => a.offendingToken).map((a) => [a.id, a.offendingToken])
  )
  useLayoutEffect(() => {
    const el = ref.current!
    if (el.textContent === value && lastPaint.current === paint) return
    const position = caretOffset(el)
    const frag = document.createDocumentFragment(),
      ranges: { start: number; end: number; id: string }[] = []
    for (const a of issues) {
      const token = a.offendingToken
      if (!token) continue
      let at = 0
      while ((at = value.indexOf(token, at)) >= 0) {
        ranges.push({ start: at, end: at + token.length, id: a.id })
        at += token.length
      }
    }
    let start = 0
    for (const r of ranges.sort((a, b) => a.start - b.start)) {
      if (r.start < start) continue
      frag.append(document.createTextNode(value.slice(start, r.start)))
      const mark = document.createElement('mark')
      mark.textContent = value.slice(r.start, r.end)
      mark.dataset.issue = r.id
      frag.append(mark)
      start = r.end
    }
    frag.append(document.createTextNode(value.slice(start)))
    el.replaceChildren(frag)
    lastPaint.current = paint
    if (position >= 0 && document.activeElement === el)
      placeCaret(el, Math.min(position, value.length))
  }, [value, paint])
  function saveCaret(el: HTMLElement) {
    const offset = caretOffset(el)
    if (offset >= 0) el.dataset.caret = String(offset)
  }
  return (
    <span
      ref={ref}
      role="textbox"
      aria-label={label}
      title={classes.includes('doc-edited') ? 'Edited' : undefined}
      data-target-sentence={id}
      data-can-merge-left={canMergeLeft}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      spellCheck={false}
      className={'doc-editable ' + classes}
      onFocus={() => {
        before.current = value
        cancel.current = false
        onStart()
      }}
      onKeyUp={(e) => saveCaret(e.currentTarget)}
      onPointerUp={(e) => saveCaret(e.currentTarget)}
      onInput={(e) => {
        saveCaret(e.currentTarget)
        onInput(e.currentTarget.textContent ?? '')
      }}
      onBlur={(e) => {
        if (!cancel.current) onFinish(before.current, e.currentTarget.textContent ?? '')
      }}
      onClick={(e) => {
        const mark = (e.target as HTMLElement).closest('mark[data-issue]') as HTMLElement | null
        if (mark?.dataset.issue) onIssue?.(mark.dataset.issue)
      }}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return
        const offset = caretOffset(e.currentTarget)
        if (onBoundary && e.altKey && e.key === 'F10') {
          e.preventDefault()
          saveCaret(e.currentTarget)
          e.currentTarget
            .closest('[data-block-id]')
            ?.querySelector<HTMLButtonElement>('.doc-micro button:not(:disabled)')
            ?.focus()
        } else if (onBoundary && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault()
          onBoundary('split', offset)
        } else if (
          onBoundary &&
          e.key === 'Backspace' &&
          offset === 0 &&
          window.getSelection()?.isCollapsed &&
          e.currentTarget.dataset.canMergeLeft === 'true'
        ) {
          e.preventDefault()
          onBoundary('left', 0)
        } else if (e.key === 'Escape') {
          e.preventDefault()
          cancel.current = true
          onCancel()
          e.currentTarget.blur()
        } else if (e.key === 'Enter') {
          e.preventDefault()
          e.currentTarget.blur()
        }
      }}
    />
  )
}
