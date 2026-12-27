#!/usr/bin/env python3
"""Build public/data/hsk-readings.json from scripts/readings/*.txt.

The readings are original texts written for this app. Their topics and order
follow the HSK 1 and HSK 2 reading lists on tiengtrungtainha.com, but none of
that site's text is used. Needs pypinyin (build-time only).

Each lesson gets pinyin for every line, and "key words": the HSK words of its
level (or below) that appear in it, hardest first.
"""
import glob
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from build_grammar import sentence_pinyin  # noqa: E402
from recorded import numbered, recorded  # noqa: E402

ROOT = os.path.dirname(HERE)
WORDS = os.path.join(ROOT, 'public', 'data', 'hsk-words.json')
GRAMMAR = os.path.join(ROOT, 'public', 'data', 'hsk-grammar.json')
OUT = os.path.join(ROOT, 'public', 'data', 'hsk-readings.json')
HAN = re.compile(r'[\u4e00-\u9fff]')
KEY_WORDS = 8


# Place names: every syllable is capitalised like a person's name.
PLACES = '河内 胡志明市 越南 中国 北京 上海 南京 杭州 西安 西湖 龙井 黄浦江 四川 长城 天安门 会安 美国 法国 英国 日本 韩国 泰国 名古屋 东京'.split()
STOP = set('我你他她它是的了得地着过好不很也都在有吗呢吧和这那一个们')


def fix_quotes(py):
    """Opening quotes hug the next word, closing quotes the previous one."""
    out, open_ = [], False
    for tok in py.split(' '):
        if tok.startswith('"') and tok != '"' and not open_:
            open_ = True
        if tok == '"' or (tok.startswith('"') and len(tok) > 1 and tok[1] in ',.?!:;'):
            if open_:  # a closing quote that pypinyin left on its own
                out[-1] += tok
                open_ = False
            else:
                out.append(tok)
                open_ = True
            continue
        if out and out[-1] == '"':
            out[-1] += tok
        else:
            out.append(tok)
        if tok.count('"') % 2 == 1 and not tok.startswith('"'):
            open_ = False
    return ' '.join(out)


def parse(path):
    lessons, cur, names = [], None, list(PLACES)
    for n, raw in enumerate(open(path, encoding='utf-8'), 1):
        line = raw.strip()
        if not line or line.startswith('#'):
            continue
        where = f'{os.path.basename(path)}:{n}'
        if line.startswith('%'):
            names.extend(line[1:].split())
            continue
        if line.startswith('@'):
            lid, title, topic, *rest = [p.strip() for p in line[1:].split('|')]
            cur = {'names': [], 'id': lid, 'title': title, 'topic': topic,
                   'grammar': rest[0].split() if rest and rest[0] else [], 'lines': [], 'questions': []}
            lessons.append(cur)
        elif line.startswith('?'):
            body, ans = line[1:].rsplit('|', 1)
            zh, vi = [p.strip() for p in body.split('=', 1)]
            ans = ans.strip()
            q = {'zh': zh, 'vi': vi}
            if ans in ('T', 'F'):
                q.update(type='tf', answer=ans == 'T')
            else:
                opts = [o.strip() for o in ans.split('/')]
                right = [i for i, o in enumerate(opts) if o.startswith('*')]
                assert len(right) == 1, where
                q.update(type='mc', options=[o.lstrip('*') for o in opts], answer=right[0])
            cur['questions'].append(q)
        else:
            assert '=' in line, where
            zh, vi = [p.strip() for p in line.split('=', 1)]
            speaker = None
            m = re.match(r'^([^：:，。！？]{1,6})[:：]\s*(.+)$', zh)
            if m:
                speaker, zh = m.group(1), m.group(2)
            used = [nm for nm in sorted(names, key=len, reverse=True) if nm in zh or nm == speaker]
            cur['names'] = sorted(set(cur['names']) | set(used))
            ln = {'zh': zh, 'pinyin': fix_quotes(sentence_pinyin(zh, used)), 'vi': vi}
            if speaker:
                ln['speaker'] = speaker
                ln['speakerPinyin'] = sentence_pinyin(speaker, [n for n in names if n in speaker])
            cur['lines'].append(ln)
    return lessons


def main():
    words = json.load(open(WORDS, encoding='utf-8'))
    grammar_ids = {g['id'] for g in json.load(open(GRAMMAR, encoding='utf-8'))}
    level = {}
    for w in words:
        level.setdefault(w['hanzi'], w['hsk'])
    out, problems = [], []
    for path in sorted(glob.glob(os.path.join(HERE, 'readings', '*.txt'))):
        hsk = int(re.search(r'hsk(\d)', os.path.basename(path)).group(1))
        for i, les in enumerate(parse(path)):
            les['hsk'] = hsk
            text = ''.join(l['zh'] for l in les['lines'])
            for nm in sorted(set(les['names']) | set(PLACES), key=len, reverse=True):
                text = text.replace(nm, '·')
            # Greedy longest match over the HSK list finds the words in the text.
            found, j = {}, 0
            while j < len(text):
                for k in range(min(6, len(text) - j), 0, -1):
                    seg = text[j:j + k]
                    if seg in level and (k > 1 or HAN.match(seg)):
                        found[seg] = level[seg]
                        j += k
                        break
                else:
                    if HAN.match(text[j]):
                        problems.append(f"{les['id']}: {text[j]} not in HSK list")
                    j += 1
            hard = [w for w, lv in found.items() if lv > hsk + 1]
            if hard:
                problems.append(f"{les['id']}: above level: {' '.join(hard)}")
            # Hardest words first; very common one-character words are left out.
            keys = sorted((w for w in found if w not in STOP), key=lambda w: (-found[w], -len(w)))
            les['keyWords'] = keys[:KEY_WORDS]
            del les['names']
            bad = [g for g in les['grammar'] if g not in grammar_ids]
            assert not bad, f"{les['id']}: unknown grammar {bad}"
            assert les['questions'], les['id']
            out.append(les)
    for n, les in enumerate(out):
        les['order'] = sum(1 for o in out[:n] if o['hsk'] == les['hsk']) + 1
    ids = [l['id'] for l in out]
    assert len(ids) == len(set(ids)), 'duplicate ids'
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    # Apart from the readings, which the app copies into each phone's own database.
    audio = {les['id']: recorded(les['id'], numbered([x['zh'] for x in les['lines']]), 'reading') for les in out}
    with open(os.path.join(os.path.dirname(OUT), 'reading-audio.json'), 'w', encoding='utf-8') as f:
        json.dump({k: v for k, v in audio.items() if v}, f, separators=(',', ':'))
    for p in problems:
        print('note:', p, file=sys.stderr)
    print(f'{len(out)} readings', file=sys.stderr)


if __name__ == '__main__':
    main()
