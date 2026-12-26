import { GAME_ID, GAME_TITLE } from './protocol'
import { CUE_GAME_ID, CUE_GAME_TITLE } from '../cue/protocol'
import { DICT_GAME_ID, DICT_GAME_TITLE, DICT_MAX_PLAYERS } from '../dict/protocol'
import { SMASH_GAME_ID, SMASH_GAME_TITLE, SMASH_MAX_PLAYERS } from '../smash/protocol'

export type GameKind = 'steven' | 'cue' | 'dictionary' | 'smash'

export type GameInfo = {
  id: GameKind
  title: string
  blurb: string
  /** Set for games hosted on a TV, with phones only for the players. */
  tvPlayers?: number
}

export const GAMES: GameInfo[] = [
  {
    id: DICT_GAME_ID,
    title: DICT_GAME_TITLE,
    blurb: 'Bluff your friends with a fake definition for a strange word. Uses a TV plus everyone’s phones.',
    tvPlayers: DICT_MAX_PLAYERS,
  },
  {
    id: SMASH_GAME_ID,
    title: SMASH_GAME_TITLE,
    blurb: 'Two clues, one ridiculous answer. Includes spoonerisms, plus geography, music and TV show rounds. Uses a TV plus everyone’s phones.',
    tvPlayers: SMASH_MAX_PLAYERS,
  },
  {
    id: GAME_ID,
    title: GAME_TITLE,
    blurb:
      'A place is named. Drop a pin where you think it is. Closest (fewest miles) wins.',
  },
  {
    id: CUE_GAME_ID,
    title: CUE_GAME_TITLE,
    blurb:
      'Hear the start of a song, then tap when you think the lyrics (or another cue) happen.',
  },
]

export function isTvGame(id: unknown): id is GameKind {
  return GAMES.some((game) => game.id === id && game.tvPlayers)
}
