#!/usr/bin/env python3
"""Add Tatoeba example sentences to public/data/hsk-words.json.

Tatoeba (https://tatoeba.org) sentences are CC BY 2.0 FR; each example keeps
its sentence id in `source` ("tatoeba:<id>") for attribution.
Run after build_hsk_words.py. Needs pypinyin (build-time only).
"""
import bz2
import csv
import json
import os
import sys
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from build_grammar import sentence_pinyin  # noqa: E402

CACHE = os.path.join(HERE, '.cache')
WORDS = os.path.join(os.path.dirname(HERE), 'public', 'data', 'hsk-words.json')
BASE = 'https://downloads.tatoeba.org/exports/per_language/'
FILES = ['cmn/cmn_sentences.tsv.bz2', 'vie/vie_sentences.tsv.bz2', 'eng/eng_sentences.tsv.bz2',
         'cmn/cmn-vie_links.tsv.bz2', 'cmn/cmn-eng_links.tsv.bz2']
MAX_LEN = 16
PER_WORD = 2

csv.field_size_limit(10**9)


def path(f):
    p = os.path.join(CACHE, os.path.basename(f))
    if not os.path.exists(p):
        os.makedirs(CACHE, exist_ok=True)
        print('downloading', f, file=sys.stderr)
        urllib.request.urlretrieve(BASE + f, p)
    return p


def rows(f):
    with bz2.open(path(f), 'rt', encoding='utf-8') as fh:
        for r in csv.reader(fh, delimiter='\t', quoting=csv.QUOTE_NONE):
            yield r


def segmenter(vocab):
    """Forward maximum matching over the dictionary's words (good enough to tell
    whether a word stands alone in a short sentence)."""
    def forward(text):
        out, i = [], 0
        while i < len(text):
            for n in (4, 3, 2, 1):
                piece = text[i:i + n]
                if n == 1 or piece in vocab:
                    out.append(piece)
                    i += n
                    break
        return out

    def backward(text):
        out, j = [], len(text)
        while j > 0:
            for n in (4, 3, 2, 1):
                piece = text[max(0, j - n):j]
                if n == 1 or piece in vocab:
                    out.append(piece)
                    j -= len(piece)
                    break
        return out

    # A word counts only if both directions agree it stands alone.
    return lambda text: set(forward(text)) & set(backward(text))


def simplified_charsets():
    simp, trad = set(), set()
    with open(os.path.join(CACHE, 'CVDICT.u8'), encoding='utf-8') as f:
        for line in f:
            if line.startswith('#'):
                continue
            parts = line.split(' ', 2)
            if len(parts) >= 2:
                trad.update(parts[0])
                simp.update(parts[1])
                VOCAB.add(parts[1])
    return simp, trad - simp


VOCAB = set()


def main():
    words = json.load(open(WORDS, encoding='utf-8'))
    simp, trad_only = simplified_charsets()
    hsk_chars = set(''.join(w['hanzi'] for w in words))
    VOCAB.update(w['hanzi'] for w in words)
    cut = segmenter(VOCAB)

    cmn = {}
    for r in rows(FILES[0]):
        sid, text = r[0], r[2].strip()
        if len(text) <= MAX_LEN and not (set(text) & trad_only) and not any(c.isascii() and c.isalnum() for c in text) \
                and not any(c in '０１２３４５６７８９' for c in text):
            cmn[sid] = text
    links_vi, links_en = {}, {}
    for r in rows(FILES[3]):
        if r[0] in cmn:
            links_vi.setdefault(r[0], []).append(r[1])
    for r in rows(FILES[4]):
        if r[0] in cmn:
            links_en.setdefault(r[0], []).append(r[1])
    need_vi = {t for ts in links_vi.values() for t in ts}
    need_en = {t for ts in links_en.values() for t in ts}
    vie = {r[0]: r[2] for r in rows(FILES[1]) if r[0] in need_vi}
    eng = {r[0]: r[2] for r in rows(FILES[2]) if r[0] in need_en}

    candidates = []
    for sid, text in cmn.items():
        vi = next((vie[t] for t in links_vi.get(sid, []) if t in vie), None)
        en = next((eng[t] for t in links_en.get(sid, []) if t in eng), None)
        if not (vi or en):
            continue
        han = [c for c in text if '\u3400' <= c <= '\u9fff']
        if not han:
            continue
        known = sum(c in hsk_chars for c in han) / len(han)
        candidates.append((sid, text, vi, en, known, cut(text)))

    total = with_vi = 0
    for w in words:
        h = w['hanzi']
        # The word must be a whole token, so 后 does not match 最后 or 后门.
        pool = [c for c in candidates if h in c[5] and c[1].rstrip('。！？') != h]
        if not pool and len(h) > 1:
            pool = [c for c in candidates if h in c[1] and c[1].rstrip('。！？') != h]
        # Prefer Vietnamese translations, sentences of known characters, then short ones.
        pool.sort(key=lambda c: (c[2] is None, -round(c[4], 1), len(c[1]), int(c[0])))
        ex, seen = [], set()
        for sid, text, vi, en, _, _ in pool:
            if text in seen:
                continue
            seen.add(text)
            e = {'zh': text, 'pinyin': sentence_pinyin(text), 'source': f'tatoeba:{sid}'}
            if vi:
                e['vi'] = vi
            if en:
                e['en'] = en
            ex.append(e)
            if len(ex) >= PER_WORD:
                break
        w['examples'] = ex
        total += bool(ex)
        with_vi += any('vi' in e for e in ex)
    from apply_vi_examples import apply
    filled, dropped = apply(words)
    print(f'Vietnamese filled for {filled} examples, {dropped} dropped', file=sys.stderr)
    with open(WORDS, 'w', encoding='utf-8') as f:
        json.dump(words, f, ensure_ascii=False, separators=(',', ':'))
    print(f'{total}/{len(words)} words have examples; {with_vi} include Vietnamese', file=sys.stderr)


if __name__ == '__main__':
    main()
