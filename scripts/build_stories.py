#!/usr/bin/env python3
"""Build public/data/stories.json from scripts/stories/*.json.

Each file holds the rows of one tab of Andy's lesson sheet as they are:
[time, 汉字, pinyin, nghĩa]. A row with only its first cell filled is a section
title; the last two sections are "Ngữ pháp cần nhớ" and "Từ khóa trong bài".
STORIES gives each tab its place in the list, its level and the app's grammar
point for every row of its grammar section, in order.
"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(os.path.dirname(HERE), 'public', 'data')
HAN = re.compile(r'[\u4e00-\u9fff]')

sys.path.insert(0, HERE)
from build_drills import load_levels, py  # noqa: E402

STORIES = [
    dict(id='hoa-qua', title='我喜欢的水果和茶', topic='Hoa quả và đồ uống tôi thích', hsk=2, grammar=[
        'hsk1-yixia', 'hsk2-yi-jiu', 'hsk2-gei-dui-gen', 'hsk2-ruguo', 'hsk2-yinwei', 'hsk1-bu-tai', 'hsk2-yibian',
        'hsk2-zui-geng', 'hsk2-yihou', 'hsk2-xian-zai', 'hsk1-yixia', 'hsk2-result-comp', 'hsk2-de-shihou', 'hsk2-v-duo-le',
        'hsk1-hui-neng', 'hsk2-zhi', 'hsk2-you-you', 'hsk1-tai-le', 'hsk1-haishi']),
    dict(id='mua-quan-ao-1', title='买衣服', topic='Đi mua quần áo', part=1, hsk=3, grammar=[
        'hsk1-xiang-yao', 'hsk2-you-you', 'hsk3-bijiao', 'hsk1-haishi', 'hsk1-ye-dou', 'hsk1-juede', 'hsk1-yixia', 'hsk1-v-bu-v']),
    dict(id='mua-quan-ao-2', title='买衣服', topic='Đi mua quần áo', part=2, hsk=3, grammar=[
        'hsk2-youdianr', 'hsk2-youdianr', 'hsk1-v-bu-v', 'hsk2-result-comp', 'hsk1-tai-le', 'hsk2-meiyou-yiyang', 'hsk2-xian-zai', 'hsk3-v-qilai']),
]


def full_width(zh):
    """The sheet mixes half-width marks into Chinese text."""
    zh = zh.translate(str.maketrans({',': '，', '?': '？', '!': '！', ':': '：', ';': '；'}))
    return re.sub(r'"([^"]*)"', r'“\1”', zh)


def check_pinyin(zh, pinyin, where):
    """Word-spaced pinyin: count vowel groups roughly to catch a line that does not belong."""
    han = len(HAN.findall(zh))
    vowels = len(re.findall(r'[aāáǎàeēéěèiīíǐìoōóǒòuūúǔùüǖǘǚǜ]+|\bn?g\b', pinyin.lower()))
    if not han * 0.6 <= vowels <= han * 1.1 + 1:
        print(f'  check pinyin {where}: {zh} | {pinyin}')


def split_word(row):
    """ "红、黄、绿" and "深 / 浅" are several words in one row."""
    parts = [[p.strip() for p in re.split(r'[、,/]', c)] for c in row]
    return list(zip(*parts)) if len(parts[0]) > 1 and len({len(p) for p in parts}) == 1 else [tuple(row)]


def syllables(hanzi, pinyin, known):
    """One syllable per character, as the app needs to colour tones: "cháng cháng"."""
    out = known.get(hanzi) or py(hanzi, [])[0].lower()
    if out.replace(' ', '') != pinyin.replace(' ', '').lower():
        print(f'  pinyin of {hanzi}: sheet {pinyin}, app {out}')
    return out


def build(meta, word_ids, points, known):
    rows = json.load(open(os.path.join(HERE, 'stories', meta['id'] + '.json'), encoding='utf-8'))
    sections = []
    for r in rows:
        if not r[1]:
            sections.append((r[0], []))
        else:
            sections[-1][1].append(r[1:])
    *text, (_, grammar), (_, words) = sections
    assert sections[-2][0] == 'Ngữ pháp cần nhớ' and sections[-1][0] == 'Từ khóa trong bài', meta['id']
    out = {k: v for k, v in meta.items() if k != 'grammar'}
    out['sections'] = []
    for title, lines in text:
        out['sections'].append({'title': title, 'lines': [{'zh': full_width(z), 'pinyin': p, 'vi': v} for z, p, v in lines]})
        for z, p, _ in lines:
            check_pinyin(z, p, meta['id'])
    all_lines = [x['zh'] for s in out['sections'] for x in s['lines']]
    assert len(grammar) == len(meta['grammar']), (meta['id'], len(grammar))
    out['grammar'] = []
    for (zh, pinyin, vi), gid in zip(grammar, meta['grammar']):
        assert gid in points, gid
        pattern, _, ex = full_width(zh).partition('\n')
        meaning, _, ex_vi = vi.partition('\n')
        out['grammar'].append({'id': gid, 'pattern': pattern, 'meaning': meaning,
                               'example': {'zh': ex, 'pinyin': pinyin.partition('\n')[2], 'vi': ex_vi}})
    out['words'] = []
    for row in words:
        for hanzi, pinyin, vi in split_word(row):
            w = {'hanzi': hanzi, 'pinyin': syllables(hanzi, pinyin, known), 'vi': vi}
            if hanzi in word_ids:
                w['wordId'] = word_ids[hanzi]
            line = next((i for i, z in enumerate(all_lines) if hanzi in z), None)
            if line is not None:
                w['line'] = line
            out['words'].append(w)
    return out


def main():
    load = lambda name: json.load(open(os.path.join(DATA, name), encoding='utf-8'))  # noqa: E731
    word_ids = {}
    for w in load('hsk-words.json'):
        word_ids.setdefault(w['hanzi'], w['id'])
    points = {g['id'] for g in load('hsk-grammar.json')}
    out = [build(m, word_ids, points, load_levels()[1]) for m in STORIES]
    json.dump(out, open(os.path.join(DATA, 'stories.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    for s in out:
        print(s['id'], sum(len(x['lines']) for x in s['sections']), 'lines,', len(s['words']), 'words,', 'not in HSK list:', ' '.join(w['hanzi'] for w in s['words'] if 'wordId' not in w), '| no line:', ' '.join(w['hanzi'] for w in s['words'] if 'line' not in w))


if __name__ == '__main__':
    main()
