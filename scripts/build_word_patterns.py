#!/usr/bin/env python3
"""Build public/data/word-patterns.json ({hanzi: [{pattern, note, example}]})
from scripts/word_patterns.txt. Original content. Needs pypinyin."""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from build_drills import DATA, load_levels  # noqa: E402
from build_speaking import line  # noqa: E402


def main():
    level, _ = load_levels()
    out, seen = {}, set()
    for n, raw in enumerate(open(os.path.join(HERE, 'word_patterns.txt'), encoding='utf-8'), 1):
        s = raw.strip()
        if not s or s.startswith('#'):
            continue
        hanzi, pattern, note, example = [p.strip() for p in s.split('|')]
        if hanzi not in level:
            print(f'{n}: {hanzi} is not in the word list, skipped', file=sys.stderr)
            continue
        assert (hanzi, pattern) not in seen, f'{n}: duplicate'
        seen.add((hanzi, pattern))
        zh, vi = [p.strip() for p in example.split('=', 1)]
        out.setdefault(hanzi, []).append({'pattern': pattern, 'note': note, 'example': line(zh, vi)})
    with open(os.path.join(DATA, 'word-patterns.json'), 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    print(f'word-patterns.json: {len(out)} words, {len(seen)} patterns')


main()
