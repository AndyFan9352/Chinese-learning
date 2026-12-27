#!/usr/bin/env python3
"""Build public/data/speaking.json from scripts/speaking/*.txt (format: see the
comment at the top of each lesson). Original content. Needs pypinyin."""
import glob
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from build_drills import DATA, load_levels, py  # noqa: E402
from recorded import numbered, recorded, speak_texts  # noqa: E402

# Topics in list order, easier ones first. Each needs a file in scripts/speaking/.
TOPICS = [
    'chao-hoi', 'gia-dinh', 'ban-be', 'so-thich', 'thoi-tiet', 'hoc-tap', 'goi-dien', 'an-uong', 'quan-ca-phe',
    'mua-ban', 'giao-hang', 'sinh-nhat-tet', 'hoi-duong', 'cat-toc', 'khach-san', 'san-bay', 'ngan-hang',
    'suc-khoe', 'thue-nha', 'cong-viec', 'phong-van', 'xuat-nhap-khau',
]


def pair(text, sep='='):
    a, b = text.split(sep, 1)
    return a.strip(), b.strip()


NAMES = ['阮明', '阮', '阿南', '阿明', '阿兰', '小兰', '小雪', '小月', '李雪', '张月', '陈静', '大卫', '北京', '河内', '大理', '云南', '上海', '越南', '中国', '海防']


def line(zh, vi):
    pinyin = py(zh, NAMES)[0]
    return {'zh': zh, 'pinyin': pinyin, 'vi': vi}


def parse(path, word_pinyin):
    les = None
    for n, raw in enumerate(open(path, encoding='utf-8'), 1):
        s = raw.strip()
        if not s or s.startswith('#'):
            continue
        kind, body = s[0], s[1:].strip()
        try:
            if kind == '@':
                lid, title, topic = [p.strip() for p in body.split('|')]
                les = {'id': lid, 'title': title, 'topic': topic, 'conversations': [], 'words': [], 'grammar': []}
            elif kind == '=':
                title, *roles = [p.strip() for p in body.split('|')]
                les['conversations'].append({'title': title, 'roles': [dict(zip(('zh', 'vi'), pair(r))) for r in roles], 'lines': []})
            elif kind == '*':
                hanzi, vi, ex, *rest = [p.strip() for p in body.split('|')]
                word = {'hanzi': hanzi, 'pinyin': rest[0] if rest else word_pinyin.get(hanzi) or py(hanzi, [])[0].lower(), 'vi': vi, 'example': line(*pair(ex))}
                if hanzi in word_pinyin:
                    word['wordId'] = f'hsk-{hanzi}'
                les['words'].append(word)
            elif kind == '+':
                pattern, meaning, note = [p.strip() for p in body.split('|')]
                les['grammar'].append({'pattern': pattern, 'meaning': meaning, 'note': note, 'examples': []})
            elif kind == '-':
                les['grammar'][-1]['examples'].append(line(*pair(body)))
            else:
                who, rest = re.split(r':\s*', s, maxsplit=1)
                conv = les['conversations'][-1]
                role = [r['zh'] for r in conv['roles']].index(who)
                conv['lines'].append({'role': role, **line(*pair(rest))})
        except (ValueError, IndexError) as e:
            raise SystemExit(f'{os.path.basename(path)}:{n}: {e}')
    return les


def main():
    _, word_pinyin = load_levels()
    ids = {w['id'] for w in json.load(open(os.path.join(DATA, 'hsk-words.json'), encoding='utf-8'))}
    done = {l['id']: l for l in (parse(p, word_pinyin) for p in sorted(glob.glob(os.path.join(HERE, 'speaking', '*.txt'))))}
    for l in done.values():
        assert all(w.get('wordId', next(iter(ids))) in ids for w in l['words'])
    assert set(done) == set(TOPICS)
    out = [done[i] for i in TOPICS]
    for l in out:
        audio = recorded(l['id'], numbered(speak_texts(l)), 'speak')
        if audio:
            l['audio'] = audio
    json.dump(out, open(os.path.join(DATA, 'speaking.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(f"speaking.json: {len(out)} topics, {sum(len(l['conversations']) for l in out)} conversations, {sum(len(l['words']) for l in out)} words")


if __name__ == '__main__':
    main()
