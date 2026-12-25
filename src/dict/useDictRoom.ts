import { useLibrary } from '../party/library'
import { usePartyRoom, type PartyGame, type PartySession } from '../party/usePartyRoom'
import { DICT_GAME_ID, type DictMessage } from './protocol'
import {
  applyDictMessage,
  emptyDictRoom,
  joinDictRoom,
  normalizeDictRoom,
  type DictRoom,
} from './roomLogic'
import { wordById } from './words'

const DICT_GAME: PartyGame<DictRoom, DictMessage> = {
  empty: emptyDictRoom,
  normalize: normalizeDictRoom,
  join: joinDictRoom,
  apply: applyDictMessage,
}

export const WORD_SET = 'words'
const setOf = (id: string) => (wordById(id) ? WORD_SET : undefined)

export function useDictRoom(session: PartySession) {
  return usePartyRoom(DICT_GAME, session)
}

export function useDictLibrary() {
  return useLibrary({ gameId: DICT_GAME_ID, oldKey: 'games-dict-seen', setOf })
}
