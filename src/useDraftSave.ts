import { useCallback, useEffect, useRef, useState } from 'react'

export type SaveStatus = 'pending' | 'saved' | 'failed' | 'conflict'

export function useDraftSave<T>(writeDraft: (value: T) => 'saved' | 'conflict') {
  const [status, setStatus] = useState<Record<string, SaveStatus>>({})
  const pending = useRef(new Map<string, T>())
  const timers = useRef(new Map<string, number>())

  const flush = useCallback(
    (id: string) => {
      const value = pending.current.get(id)
      if (value === undefined) return
      clearTimeout(timers.current.get(id))
      timers.current.delete(id)
      let result: SaveStatus
      try {
        result = writeDraft(value)
        if (result === 'saved') pending.current.delete(id)
      } catch {
        result = 'failed'
      }
      setStatus((previous) => ({ ...previous, [id]: result }))
    },
    [writeDraft]
  )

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

  function queue(id: string, value: T) {
    pending.current.set(id, value)
    clearTimeout(timers.current.get(id))
    setStatus((previous) =>
      previous[id] === 'pending' ? previous : { ...previous, [id]: 'pending' }
    )
    timers.current.set(
      id,
      window.setTimeout(() => flush(id), 250)
    )
  }

  return { status, queue, retry: flush }
}
