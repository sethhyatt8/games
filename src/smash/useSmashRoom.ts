import { seenPrompts, usePartyRoom, type PartyGame, type PartySession } from '../party/usePartyRoom'
import type { SmashMessage } from './protocol'
import {
  applySmashMessage,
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
  promptId: (room) => room.cardId,
  seenKey: 'games-smash-seen',
}

export const seenCardIds = () => seenPrompts(SMASH_GAME.seenKey)

export function useSmashRoom(session: PartySession) {
  return usePartyRoom(SMASH_GAME, session)
}
