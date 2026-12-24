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

# Topics in list order. A topic without a lesson file yet is shown as "coming".
TOPICS = [
    ('chao-hoi', '打招呼', 'Chào hỏi và giới thiệu'), ('gia-dinh', '我的家人', 'Gia đình'),
    ('ban-be', '新朋友', 'Bạn bè'), ('so-thich', '爱好', 'Sở thích'),
    ('thoi-tiet', '天气', 'Thời tiết'), ('hoc-tap', '学习', 'Học tập'),
    ('an-uong', '在饭馆', 'Ăn uống'), ('mua-ban', '买东西', 'Mua sắm'),
    ('hoi-duong', '问路', 'Hỏi đường'), ('khach-san', '在酒店', 'Khách sạn'),
    ('suc-khoe', '看医生', 'Khám bệnh'), ('cong-viec', '工作', 'Công việc'),
    ('phong-van', '面试', 'Phỏng vấn'), ('xuat-nhap-khau', '进出口', 'Xuất nhập khẩu'),
]


def pair(text, sep='='):
    a, b = text.split(sep, 1)
    return a.strip(), b.strip()


# Readings pypinyin gets wrong in context: (characters, its reading, right reading).
FIXES = [('睡不着', 'shuì bù zhe', 'shuì bù zháo'), ('一楼', 'yì lóu', 'yī lóu'), ('行李', 'xíng lǐ', 'xíng li')]


def line(zh, vi):
    pinyin = py(zh, ['阮'])[0]
    for han, wrong, right in FIXES:
        if han in zh:
            pinyin = pinyin.replace(wrong, right)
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
    assert set(done) <= {t[0] for t in TOPICS}
    out = [done.get(i) or {'id': i, 'title': zh, 'topic': vi, 'conversations': [], 'words': [], 'grammar': []} for i, zh, vi in TOPICS]
    json.dump(out, open(os.path.join(DATA, 'speaking.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(f'speaking.json: {len(done)}/{len(TOPICS)} topics')


main()
