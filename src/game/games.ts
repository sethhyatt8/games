import { GAME_ID, GAME_TITLE } from './protocol'
import { CUE_GAME_ID, CUE_GAME_TITLE } from '../cue/protocol'
import { DICT_GAME_ID, DICT_GAME_TITLE } from '../dict/protocol'

export type GameKind = 'steven' | 'cue' | 'dictionary'

export type GameInfo = {
  id: GameKind
  title: string
  blurb: string
}

export const GAMES: GameInfo[] = [
  {
    id: DICT_GAME_ID,
    title: DICT_GAME_TITLE,
    blurb: 'Bluff your friends with a fake definition for a strange word. Uses a TV plus everyone’s phones.',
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
