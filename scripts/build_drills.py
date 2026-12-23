#!/usr/bin/env python3
"""Build public/data/hsk-listening.json and hsk-cloze.json.

Both are original content written for this app (scripts/listening/*.txt and
scripts/cloze/*.txt). Listening lessons are dictation: the learner hears each
sentence and types it. Cloze lessons are single sentences with one word in
[brackets] that the learner types. Needs pypinyin (build-time only).

Prints a note for every word above the lesson's HSK level so the texts can be
kept at level.
"""
import glob
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from build_grammar import sentence_pinyin  # noqa: E402
from build_readings import PLACES, fix_quotes  # noqa: E402

ROOT = os.path.dirname(HERE)
DATA = os.path.join(ROOT, 'public', 'data')
HAN = re.compile(r'[\u4e00-\u9fff]')


def load_levels():
    words = json.load(open(os.path.join(DATA, 'hsk-words.json'), encoding='utf-8'))
    level, pinyin = {}, {}
    for w in words:
        level.setdefault(w['hanzi'], w['hsk'])
        pinyin.setdefault(w['hanzi'], w['pinyin'])
    return level, pinyin


def above_level(text, hsk, level, names):
    for nm in sorted(set(names) | set(PLACES), key=len, reverse=True):
        text = text.replace(nm, '·')
    hard, j = [], 0
    while j < len(text):
        for k in range(min(6, len(text) - j), 0, -1):
            seg = text[j:j + k]
            if seg in level and (k > 1 or HAN.match(seg)):
                if level[seg] > hsk:
                    hard.append(seg)
                j += k
                break
        else:
            if HAN.match(text[j]):
                hard.append(text[j] + '?')
            j += 1
    return hard


def lessons_of(path):
    """Yield (header, [(line, where)]) per lesson, plus the file's names."""
    names, out, cur = list(PLACES), [], None
    for n, raw in enumerate(open(path, encoding='utf-8'), 1):
        line = raw.strip()
        if not line or line.startswith('#'):
            continue
        if line.startswith('%'):
            names.extend(line[1:].split())
        elif line.startswith('@'):
            lid, title, topic = [p.strip() for p in line[1:].split('|')]
            cur = {'id': lid, 'title': title, 'topic': topic, 'raw': []}
            out.append(cur)
        else:
            assert '=' in line, f'{path}:{n}'
            cur['raw'].append((line, f'{os.path.basename(path)}:{n}'))
    return out, names


def py(zh, names):
    used = [nm for nm in sorted(names, key=len, reverse=True) if nm in zh]
    return fix_quotes(sentence_pinyin(zh, used)), used


def build_listening(level, problems):
    out = []
    for path in sorted(glob.glob(os.path.join(HERE, 'listening', '*.txt'))):
        hsk = int(re.search(r'hsk(\d)', os.path.basename(path)).group(1))
        lessons, names = lessons_of(path)
        for les in lessons:
            items = []
            for line, where in les.pop('raw'):
                zh, vi = [p.strip() for p in line.split('=', 1)]
                speaker = None
                m = re.match(r'^([^：:，。！？]{1,6}):\s*(.+)$', zh)
                if m:
                    speaker, zh = m.group(1), m.group(2)
                pinyin, _ = py(zh, names)
                item = {'zh': zh, 'pinyin': pinyin, 'vi': vi}
                if speaker:
                    item['speaker'] = speaker
                items.append(item)
                hard = above_level(zh, hsk, level, names)
                if hard:
                    problems.append(f"{where} {les['id']}: {' '.join(hard)}")
            les.update(kind='listen', hsk=hsk, items=items)
            out.append(les)
    return out


def build_cloze(level, pinyin_of, problems):
    out = []
    for path in sorted(glob.glob(os.path.join(HERE, 'cloze', '*.txt'))):
        hsk = int(re.search(r'hsk(\d)', os.path.basename(path)).group(1))
        lessons, names = lessons_of(path)
        for les in lessons:
            items = []
            for line, where in les.pop('raw'):
                zh, vi = [p.strip() for p in line.split('=', 1)]
                m = re.fullmatch(r'(.*)\[([^\]]+)\](.*)', zh)
                assert m and '[' not in m.group(1) + m.group(3), f'{where}: needs exactly one [word]'
                before, answer, after = m.groups()
                full = before + answer + after
                pinyin, used = py(full, names)
                ans_py = pinyin_of.get(answer) or sentence_pinyin(answer, [n for n in used if n in answer])
                items.append({'before': before, 'answer': answer, 'after': after, 'pinyin': pinyin, 'answerPinyin': ans_py, 'vi': vi})
                hard = above_level(full, hsk, level, names)
                if hard:
                    problems.append(f"{where} {les['id']}: {' '.join(hard)}")
                if level.get(answer, 9) > hsk:
                    problems.append(f"{where} {les['id']}: answer {answer} not an HSK {hsk} word")
            les.update(kind='cloze', hsk=hsk, items=items)
            out.append(les)
    return out


def finish(lessons, name):
    for n, les in enumerate(lessons):
        les['order'] = sum(1 for o in lessons[:n] if o['hsk'] == les['hsk']) + 1
    ids = [l['id'] for l in lessons]
    assert len(ids) == len(set(ids)), f'duplicate ids in {name}'
    with open(os.path.join(DATA, name), 'w', encoding='utf-8') as f:
        json.dump(lessons, f, ensure_ascii=False, separators=(',', ':'))
    counts = {}
    for l in lessons:
        counts.setdefault(l['hsk'], [0, 0])
        counts[l['hsk']][0] += 1
        counts[l['hsk']][1] += len(l['items'])
    print(f'{name}: ' + ', '.join(f'HSK {h}: {a} lessons / {b} sentences' for h, (a, b) in sorted(counts.items())), file=sys.stderr)


def main():
    level, pinyin_of = load_levels()
    problems = []
    finish(build_listening(level, problems), 'hsk-listening.json')
    finish(build_cloze(level, pinyin_of, problems), 'hsk-cloze.json')
    for p in problems:
        print('note:', p, file=sys.stderr)


if __name__ == '__main__':
    main()
