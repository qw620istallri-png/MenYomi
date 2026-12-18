"""Editorial stroke groups for menu kanji. Numbers refer to the bundled KanjiVG order.
A count takes the next N unused strokes. A comma list selects 1-based positions.
* takes the remainder. Each group has a pigment, optional :glyph link and bilingual caption.
Shape labels describe the current handwriting, not the historical meaning.
A single pigment alone means we deliberately keep the entire sign in one ink.
"""
from pathlib import Path
import re

# Indigo, water, leaf, wood, vermilion, gold, clay, violet, pale ice, salmon, ink.
PIGMENTS = dict(i='#293e67', b='#1b7099', g='#287653', w='#844c30', r='#c53922',
                y='#e69a10', o='#ad6019', v='#794776', a='#419fc2', s='#db654a', k='#24201d')

def compile_guides(data):
    guides = {}
    for line in Path(__file__).with_name('visuals.txt').read_text(encoding='utf8').splitlines():
        if not line or line.startswith('#'):
            continue
        ch, *specs = line.split('|')
        if ch in guides or not 1 <= len(specs) <= 3:
            raise ValueError(line)
        remaining = list(range(len(data['kvg'][ch]['d'])))
        groups = []
        if specs[0] in PIGMENTS:
            if len(specs) != 1:
                raise ValueError(line)
            guides[ch] = PIGMENTS[specs[0]]
            continue
        for spec in specs:
            count, name = re.fullmatch(r'([0-9,]+|\*)(.+)', spec).groups()
            if ',' in count:
                strokes = [int(n)-1 for n in count.split(',')]
            else:
                strokes = remaining[:] if count == '*' else remaining[:int(count)]
                if count != '*' and len(strokes) != int(count):
                    raise ValueError(line)
            for n in strokes:
                remaining.remove(n)
            code, label = name.split(' ', 1)
            ink, _, link = code.partition(':')
            if len(link) > 1:
                raise ValueError(line)
            fr, en = label.split('/')
            if not (strokes and fr and en):
                raise ValueError(line)
            sound = fr.startswith('Indice phonétique')
            if sound != ('sound component' in en.lower()):
                raise ValueError(line)
            groups.append([link, strokes, fr, en, PIGMENTS[ink], sound])
        if remaining or len({group[4] for group in groups}) != len(groups):
            raise ValueError(line)
        guides[ch] = groups
    required = set(re.findall('[一-鿿〇]', ''.join(w[0] for w in data['words'])))
    if required - guides.keys():
        raise ValueError('Missing kanji guides: ' + ''.join(sorted(required - guides.keys())))
    return guides
