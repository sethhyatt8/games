export type DictWord = {
  id: string
  word: string
  partOfSpeech: string
  say: string
  definition: string
  /** Words that share a pair are the same joke twice, so one game never uses both. */
  pair?: string
}

export const DICT_WORDS: DictWord[] = [
  {
    "id": "dict-01",
    "word": "ucalegon",
    "partOfSpeech": "noun",
    "say": "yoo-KAL-uh-gon",
    "definition": "A neighbor whose house is on fire"
  },
  {
    "id": "dict-02",
    "word": "spanghew",
    "partOfSpeech": "verb",
    "say": "SPANG-hyoo",
    "definition": "To fling a frog into the air from the end of a stick"
  },
  {
    "id": "dict-03",
    "word": "groak",
    "partOfSpeech": "verb",
    "say": "rhymes with croak",
    "definition": "To stare at people who are eating, hoping they'll share"
  },
  {
    "id": "dict-04",
    "word": "gongoozler",
    "partOfSpeech": "noun",
    "say": "gon-GOOZ-ler",
    "definition": "A person who idly watches boats on a canal"
  },
  {
    "id": "dict-05",
    "word": "nudiustertian",
    "partOfSpeech": "adjective",
    "say": "noo-dee-us-TUR-shun",
    "definition": "Relating to the day before yesterday"
  },
  {
    "id": "dict-06",
    "word": "jentacular",
    "partOfSpeech": "adjective",
    "say": "jen-TAK-yuh-ler",
    "definition": "Relating to breakfast"
  },
  {
    "id": "dict-07",
    "word": "nurdle",
    "partOfSpeech": "noun",
    "say": "NUR-dul",
    "definition": "The wave-shaped blob of toothpaste on a toothbrush"
  },
  {
    "id": "dict-08",
    "word": "snollygoster",
    "partOfSpeech": "noun",
    "say": "SNOL-ee-goss-ter",
    "definition": "A shrewd person with no principles"
  },
  {
    "id": "dict-09",
    "word": "absquatulate",
    "partOfSpeech": "verb",
    "say": "ab-SKWOCH-uh-layt",
    "definition": "To leave suddenly, often without explaining why"
  },
  {
    "id": "dict-10",
    "word": "gardyloo",
    "partOfSpeech": "interjection",
    "say": "gar-dee-LOO",
    "definition": "A warning shouted before throwing slops out a window"
  },
  {
    "id": "dict-11",
    "word": "smellfungus",
    "partOfSpeech": "noun",
    "say": "SMEL-fung-gus",
    "definition": "A person who finds fault with everything"
  },
  {
    "id": "dict-12",
    "word": "quockerwodger",
    "partOfSpeech": "noun",
    "say": "KWOK-er-woj-er",
    "definition": "A wooden puppet that jerks when its string is pulled"
  },
  {
    "id": "dict-13",
    "word": "pogonotrophy",
    "partOfSpeech": "noun",
    "say": "po-guh-NAH-truh-fee",
    "definition": "The growing of a beard"
  },
  {
    "id": "dict-14",
    "word": "hircine",
    "partOfSpeech": "adjective",
    "say": "HER-syne",
    "definition": "Smelling like a goat",
    "pair": "animal-smell"
  },
  {
    "id": "dict-15",
    "word": "fudgel",
    "partOfSpeech": "verb",
    "say": "FUJ-uhl",
    "definition": "To pretend to work without actually getting anything done"
  },
  {
    "id": "dict-16",
    "word": "lanspresado",
    "partOfSpeech": "noun",
    "say": "lan-spruh-SAH-doh",
    "definition": "Someone who always shows up with no money"
  },
  {
    "id": "dict-17",
    "word": "curglaff",
    "partOfSpeech": "noun",
    "say": "KUR-glaf",
    "definition": "The shock of plunging into cold water"
  },
  {
    "id": "dict-18",
    "word": "scurryfunge",
    "partOfSpeech": "noun",
    "say": "SKUR-ee-funj",
    "definition": "A mad rush to tidy the house before a visitor knocks"
  },
  {
    "id": "dict-20",
    "word": "tyrotoxism",
    "partOfSpeech": "noun",
    "say": "ty-roh-TOK-siz-um",
    "definition": "Poisoning by cheese"
  },
  {
    "id": "dict-21",
    "word": "jumentous",
    "partOfSpeech": "adjective",
    "say": "joo-MEN-tus",
    "definition": "Smelling like horse urine",
    "pair": "animal-smell"
  },
  {
    "id": "dict-22",
    "word": "nidorosity",
    "partOfSpeech": "noun",
    "say": "ny-duh-ROSS-ih-tee",
    "definition": "A burp that tastes like undigested roast meat"
  },
  {
    "id": "dict-23",
    "word": "acersecomic",
    "partOfSpeech": "noun",
    "say": "ay-sur-suh-KOM-ik",
    "definition": "A person whose hair has never been cut"
  },
  {
    "id": "dict-24",
    "word": "hippanthropy",
    "partOfSpeech": "noun",
    "say": "hih-PAN-thruh-pee",
    "definition": "The delusion that you are turning into a horse",
    "pair": "animal-delusion"
  },
  {
    "id": "dict-25",
    "word": "kirkbuzzer",
    "partOfSpeech": "noun",
    "say": "KURK-buz-er",
    "definition": "A person who robs churches"
  },
  {
    "id": "dict-26",
    "word": "keraunoscopia",
    "partOfSpeech": "noun",
    "say": "kuh-raw-nuh-SKOH-pee-uh",
    "definition": "Telling the future by listening to thunder"
  },
  {
    "id": "dict-27",
    "word": "zumbooruk",
    "partOfSpeech": "noun",
    "say": "ZUM-buh-ruk",
    "definition": "A small cannon fired from the back of a camel"
  },
  {
    "id": "dict-28",
    "word": "comflogisticate",
    "partOfSpeech": "verb",
    "say": "kom-fluh-JIS-tih-kayt",
    "definition": "To confuse someone completely"
  },
  {
    "id": "dict-29",
    "word": "lunting",
    "partOfSpeech": "verb",
    "say": "LUN-ting",
    "definition": "Walking while smoking a pipe"
  },
  {
    "id": "dict-30",
    "word": "uhtceare",
    "partOfSpeech": "noun",
    "say": "OOT-kay-ar-uh",
    "definition": "Lying awake before dawn, worrying"
  },
  {
    "id": "dict-31",
    "word": "ultracrepidarian",
    "partOfSpeech": "noun",
    "say": "ul-truh-krep-ih-DAIR-ee-un",
    "definition": "A person who gives opinions on subjects they know nothing about"
  },
  {
    "id": "dict-32",
    "word": "ulotrichous",
    "partOfSpeech": "adjective",
    "say": "yoo-LOT-rih-kus",
    "definition": "Having tightly curled hair"
  },
  {
    "id": "dict-33",
    "word": "cockalorum",
    "partOfSpeech": "noun",
    "say": "kok-uh-LOR-um",
    "definition": "A small, boastful, self-important person"
  },
  {
    "id": "dict-34",
    "word": "wamblecropt",
    "partOfSpeech": "adjective",
    "say": "WOM-bul-kropt",
    "definition": "Overcome with indigestion"
  },
  {
    "id": "dict-35",
    "word": "kench",
    "partOfSpeech": "verb",
    "say": "KENCH",
    "definition": "To laugh loudly"
  },
  {
    "id": "dict-36",
    "word": "deipnosophist",
    "partOfSpeech": "noun",
    "say": "dype-NOSS-uh-fist",
    "definition": "A person who talks wisely over dinner"
  },
  {
    "id": "dict-37",
    "word": "smicker",
    "partOfSpeech": "verb",
    "say": "SMIK-er",
    "definition": "To look at somebody amorously"
  },
  {
    "id": "dict-38",
    "word": "cockernony",
    "partOfSpeech": "noun",
    "say": "kok-er-NON-ee",
    "definition": "A woman's hair gathered up into a bun"
  },
  {
    "id": "dict-39",
    "word": "gobemouche",
    "partOfSpeech": "noun",
    "say": "gohb-MOOSH",
    "definition": "A gullible person"
  },
  {
    "id": "dict-40",
    "word": "snickersnee",
    "partOfSpeech": "noun",
    "say": "SNIK-er-snee",
    "definition": "A large knife"
  },
  {
    "id": "dict-41",
    "word": "kakorrhaphiophobia",
    "partOfSpeech": "noun",
    "say": "kak-uh-raf-ee-uh-FOH-bee-uh",
    "definition": "Fear of failure"
  },
  {
    "id": "dict-42",
    "word": "taradiddle",
    "partOfSpeech": "noun",
    "say": "tair-uh-DID-ul",
    "definition": "A fib, or pretentious nonsense"
  },
  {
    "id": "dict-43",
    "word": "crepehanger",
    "partOfSpeech": "noun",
    "say": "KRAYP-hang-er",
    "definition": "A person who always expects the worst"
  },
  {
    "id": "dict-44",
    "word": "boanthropy",
    "partOfSpeech": "noun",
    "say": "boh-AN-thruh-pee",
    "definition": "The delusion that you are an ox",
    "pair": "animal-delusion"
  },
  {
    "id": "dict-45",
    "word": "atpatruus",
    "partOfSpeech": "noun",
    "say": "at-PAT-roo-us",
    "definition": "Your great-grandfather's grandfather's brother"
  },
  {
    "id": "dict-46",
    "word": "tatterdemalion",
    "partOfSpeech": "noun",
    "say": "tat-er-dih-MAYL-yun",
    "definition": "A person dressed in ragged clothing"
  },
  {
    "id": "dict-47",
    "word": "amatorculist",
    "partOfSpeech": "noun",
    "say": "am-uh-TOR-kyoo-list",
    "definition": "A little, insignificant lover"
  },
  {
    "id": "dict-48",
    "word": "penultimatum",
    "partOfSpeech": "noun",
    "say": "pen-ul-tih-MAY-tum",
    "definition": "A demand that is almost an ultimatum"
  },
  {
    "id": "dict-49",
    "word": "borborygmus",
    "partOfSpeech": "noun",
    "say": "bor-buh-RIG-mus",
    "definition": "The rumbling of a stomach"
  },
  {
    "id": "dict-50",
    "word": "bumfuzzle",
    "partOfSpeech": "verb",
    "say": "BUM-fuz-ul",
    "definition": "To confuse or fluster"
  }
]

export function wordById(id: string) {
  return DICT_WORDS.find((word) => word.id === id)
}

export function pickWord(
  usedIds: string[],
  avoidIds: string[] = [],
  random: () => number = Math.random,
): DictWord {
  const pairs = new Set(usedIds.map((id) => wordById(id)?.pair).filter(Boolean))
  const unused = DICT_WORDS.filter(
    (word) => !usedIds.includes(word.id) && !(word.pair && pairs.has(word.pair)),
  )
  const fresh = unused.filter((word) => !avoidIds.includes(word.id))
  const pool = fresh.length > 0 ? fresh : unused.length > 0 ? unused : DICT_WORDS
  return pool[Math.floor(random() * pool.length)]!
}
