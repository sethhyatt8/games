import { seenPrompts, usePartyRoom, type PartyGame, type PartySession } from '../party/usePartyRoom'
import type { DictMessage } from './protocol'
import {
  applyDictMessage,
  emptyDictRoom,
  joinDictRoom,
  normalizeDictRoom,
  type DictRoom,
} from './roomLogic'

const DICT_GAME: PartyGame<DictRoom, DictMessage> = {
  empty: emptyDictRoom,
  normalize: normalizeDictRoom,
  join: joinDictRoom,
  apply: applyDictMessage,
  promptId: (room) => room.wordId,
  seenKey: 'games-dict-seen',
}

export const seenWordIds = () => seenPrompts(DICT_GAME.seenKey)

export function useDictRoom(session: PartySession) {
  return usePartyRoom(DICT_GAME, session)
}
