"""Fill in Vietnamese for example sentences that Tatoeba has no Vietnamese for.

scripts/data/vi_examples.json maps a Chinese sentence to its Vietnamese
translation (written by Claude from the Chinese and the Tatoeba English).
A value of "-" drops the sentence: crude, sexual or political lines that
don't belong in a study deck.

Run on its own to update public/data/hsk-words.json in place, or import
apply() from build_examples.py.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
TRANSLATIONS = os.path.join(HERE, 'data', 'vi_examples.json')
WORDS = os.path.join(HERE, '..', 'public', 'data', 'hsk-words.json')


def apply(words):
    vi = json.load(open(TRANSLATIONS, encoding='utf-8'))
    filled = dropped = 0
    for w in words:
        kept = []
        for e in w.get('examples', []):
            t = vi.get(e['zh'])
            if t == '-':
                dropped += 1
                continue
            if not e.get('vi') and t:
                e['vi'] = t
                e['viBy'] = 'claude'
                filled += 1
            kept.append(e)
        w['examples'] = kept
    return filled, dropped


def main():
    words = json.load(open(WORDS, encoding='utf-8'))
    filled, dropped = apply(words)
    with open(WORDS, 'w', encoding='utf-8') as f:
        json.dump(words, f, ensure_ascii=False, separators=(',', ':'))
    missing = sum(1 for w in words for e in w['examples'] if not e.get('vi'))
    print(f'filled {filled}, dropped {dropped}, still without Vietnamese {missing}', file=sys.stderr)


if __name__ == '__main__':
    main()
