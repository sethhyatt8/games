import { useLibrary } from '../party/library'
import { usePartyRoom, type PartyGame, type PartySession } from '../party/usePartyRoom'
import { SMASH_GAME_ID, type SmashMessage } from './protocol'
import {
  applySmashMessage,
  cardById,
  emptySmashRoom,
  joinSmashRoom,
  normalizeSmashRoom,
  type SmashRoom,
} from './roomLogic'

const SMASH_GAME: PartyGame<SmashRoom, SmashMessage> = {
  empty: emptySmashRoom,
  normalize: normalizeSmashRoom,
  join: joinSmashRoom,
  apply: applySmashMessage,
}

const setOf = (id: string) => cardById(id)?.pack

export function useSmashRoom(session: PartySession) {
  return usePartyRoom(SMASH_GAME, session)
}

export function useSmashLibrary() {
  return useLibrary({ gameId: SMASH_GAME_ID, oldKey: 'games-smash-seen', setOf })
}
