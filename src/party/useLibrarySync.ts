import { useEffect } from 'react'
import type { useLibrary } from './library'
import type { Library } from './played'

type LibraryRoom = { phase: string; library: Library }

const same = (a: Library, b: Library) =>
  a.played.length === b.played.length &&
  a.played.every((id) => b.played.includes(id)) &&
  Object.keys({ ...a.numbers, ...b.numbers }).every((set) => a.numbers[set] === b.numbers[set])

/** The TV saves what gets played, and tells the room what's left before each game. */
export function useLibrarySync(
  room: LibraryRoom | null,
  shared: ReturnType<typeof useLibrary>,
  game: { usedIds: string[]; set: string; number: number },
  tell: (library: Library) => void,
) {
  const { library, retire } = shared
  const usedKey = game.usedIds.join(' ')
  const playing = room !== null && room.phase !== 'lobby'
  useEffect(() => {
    if (!room || !library || !playing) return
    const ids = usedKey
      .split(' ')
      .filter((id) => id && room.library.played.includes(id) && !library.played.includes(id))
    if (ids.length > 0) retire(ids, game.set, game.number)
  }, [game.number, game.set, library, playing, retire, room, usedKey])

  const between = room?.phase === 'lobby' || room?.phase === 'finale'
  useEffect(() => {
    if (!room || !library || !between || same(room.library, library)) return
    // At the end of a game, the last clue may still be on its way into the saved list.
    if (room.phase === 'finale' && room.library.played.some((id) => !library.played.includes(id))) return
    tell(library)
  }, [between, library, room, tell])
}
