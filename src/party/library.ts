import { useCallback, useEffect, useState } from 'react'
import { rtdbGet, rtdbSet } from '../game/rtdb'
import { EMPTY_LIBRARY, isRecord, normalizeLibrary, type Library } from './played'

const readList = (key: string): string[] => {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(list) ? list.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}

type Options = {
  gameId: string
  /** Where the first version kept its list, on the TV only. */
  oldKey: string
  /** Which set a clue belongs to. */
  setOf: (id: string) => string | undefined
}

export function useLibrary({ gameId, oldKey, setOf }: Options) {
  const [library, setLibrary] = useState<Library | null>(null)
  const path = `games/_played/${gameId}`

  useEffect(() => {
    let stopped = false
    async function load() {
      // A dropped connection must not look like "nothing has been played".
      let data: unknown
      for (let attempt = 1; ; attempt += 1) {
        try {
          data = (await rtdbGet(path)).data
          break
        } catch (error) {
          if (attempt === 4) throw error
          await new Promise((done) => window.setTimeout(done, attempt * 1000))
        }
      }
      const record = isRecord(data) ? data : {}
      const played = new Set(Object.keys(isRecord(record.clues) ? record.clues : {}))
      const { numbers } = normalizeLibrary({ numbers: record.numbers })
      // Bring over what this TV remembers from before the shared list existed.
      for (const id of readList(oldKey)) {
        const set = setOf(id)
        if (!set || played.has(id)) continue
        played.add(id)
        void rtdbSet(`${path}/clues/${id}`, Date.now()).catch(() => undefined)
        if (!numbers[set]) {
          numbers[set] = 1
          void rtdbSet(`${path}/numbers/${set}`, 1).catch(() => undefined)
        }
      }
      try {
        localStorage.removeItem(oldKey)
      } catch {
        // Nothing to clean up.
      }
      if (!stopped) setLibrary({ played: [...played], numbers })
    }
    load().catch(() => {
      if (!stopped) setLibrary(EMPTY_LIBRARY)
    })
    return () => {
      stopped = true
    }
  }, [oldKey, path, setOf])

  const retire = useCallback(
    (ids: string[], set: string, number: number) => {
      setLibrary((old) => {
        const base = old ?? EMPTY_LIBRARY
        const fresh = ids.filter((id) => !base.played.includes(id))
        if (fresh.length === 0 && base.numbers[set] === number) return old
        return {
          played: [...base.played, ...fresh],
          numbers: { ...base.numbers, [set]: number },
        }
      })
      for (const id of ids) void rtdbSet(`${path}/clues/${id}`, Date.now()).catch(() => undefined)
      void rtdbSet(`${path}/numbers/${set}`, number).catch(() => undefined)
    },
    [path],
  )

  /** Puts a finished set back in play, from round 1. */
  const bringBack = useCallback(
    (set: string) => {
      const ids = (library?.played ?? []).filter((id) => setOf(id) === set)
      setLibrary((old) => {
        if (!old) return old
        const numbers = { ...old.numbers }
        delete numbers[set]
        return { played: old.played.filter((id) => setOf(id) !== set), numbers }
      })
      for (const id of ids) void rtdbSet(`${path}/clues/${id}`, null).catch(() => undefined)
      void rtdbSet(`${path}/numbers/${set}`, null).catch(() => undefined)
    },
    [library, path, setOf],
  )

  return { library, retire, bringBack }
}
