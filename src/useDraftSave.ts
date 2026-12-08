import { useCallback, useEffect, useRef, useState } from 'react'
import type { DeckState } from './model'
import { writeDraft } from './services/drafts'

export type SaveStatus = 'pending' | 'saved' | 'failed' | 'conflict'

export function useDraftSave() {
  const [status, setStatus] = useState<Record<string, SaveStatus>>({})
  const pending = useRef(new Map<string, DeckState>())
  const timers = useRef(new Map<string, number>())

  const flush = useCallback((id: string) => {
    const deck = pending.current.get(id)
    if (!deck) return
    clearTimeout(timers.current.get(id))
    timers.current.delete(id)
    let result: SaveStatus
    try {
      result = writeDraft(deck)
      if (result === 'saved') pending.current.delete(id)
    } catch {
      result = 'failed'
    }
    setStatus((previous) => ({ ...previous, [id]: result }))
  }, [])

  useEffect(() => {
    const flushAll = () => {
      for (const id of pending.current.keys()) flush(id)
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushAll()
    }
    window.addEventListener('pagehide', flushAll)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('pagehide', flushAll)
      document.removeEventListener('visibilitychange', onVisibility)
      flushAll()
    }
  }, [flush])

  function queue(deck: DeckState) {
    pending.current.set(deck.id, deck)
    clearTimeout(timers.current.get(deck.id))
    setStatus((previous) =>
      previous[deck.id] === 'pending' ? previous : { ...previous, [deck.id]: 'pending' }
    )
    timers.current.set(
      deck.id,
      window.setTimeout(() => flush(deck.id), 250)
    )
  }

  return { status, queue, retry: flush }
}
