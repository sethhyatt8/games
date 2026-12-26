"""Rebuilds src/smash/cards.ts from the card library.

    python3 scripts/import-cards.py path/to/ops-inbox/hog/content

Shelved cards are left out.
"""
import json, os, sys

src = sys.argv[1]
PACKS = [
    ('mix', 'hog-master-set-v2.json'),
    ('geography', 'hog-geography.json'),
    ('music', 'hog-music.json'),
    ('seinfeld', 'hog-insider-seinfeld.json'),
    ('office', 'hog-insider-the-office.json'),
    ('bell', 'hog-insider-saved-by-the-bell.json'),
    ('marvel', 'hog-insider-mcu.json'),
]
cards = []
for pack, name in PACKS:
    data = json.load(open(os.path.join(src, name)))
    for c in data['answer_smash']:
        if c['status'] == 'shelf':
            continue
        cards.append(dict(id=c['id'], kind='smash', pack=pack, clues=[c['clue_a'], c['clue_b']],
                          parts=[c['answer_a'], c['answer_b']], answer=c['smashed_answer']))
    for c in data['spoonerisms']:
        if c['status'] == 'shelf':
            continue
        first, second = c['clue'].rstrip('.').split(' and ', 1)
        second = second[0].upper() + second[1:]
        cards.append(dict(id=c['id'], kind='swap', pack=pack, clues=[first, second],
                          parts=[c['original_phrase'], c['spoonerism_answer']],
                          answer=f"{c['original_phrase']} / {c['spoonerism_answer']}"))
assert len({c['id'] for c in cards}) == len(cards), 'duplicate ids'
body = ',\n'.join('  ' + json.dumps(c, ensure_ascii=False) for c in cards)
open('src/smash/cards.ts', 'w').write(
    "// Built by scripts/import-cards.py. Edit the card library, not this file.\n"
    "import type { SmashCard } from './protocol'\n\n"
    f"export const SMASH_CARDS: SmashCard[] = [\n{body},\n]\n")
print(len(cards), 'cards')
