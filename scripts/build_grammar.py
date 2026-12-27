#!/usr/bin/env python3
"""Build public/data/hsk-grammar.json from scripts/grammar_hsk*.py.

Pinyin for example sentences is generated with pypinyin (build-time only:
`pip install pypinyin`) and then fixed for common particles.
"""
import json
import os
import re
import sys

from pypinyin import Style, pinyin

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import grammar_hsk1  # noqa: E402
import grammar_hsk2  # noqa: E402
import grammar_stories  # noqa: E402
from grammar_options import OPTIONS  # noqa: E402

OUT = os.path.join(os.path.dirname(HERE), 'public', 'data', 'hsk-grammar.json')
PUNCT = {'。': '.', '，': ',', '？': '?', '！': '!', '：': ':', '“': '"', '”': '"', '、': ',', '；': ';'}
HAN = re.compile(r'[\u3400-\u9fff]')
# Word-level readings (neutral tones, common pypinyin slips). Multi-char keys
# map to space-separated syllables, one per character.
WORDS = {
    '妈妈': 'mā ma', '爸爸': 'bà ba', '哥哥': 'gē ge', '姐姐': 'jiě jie', '喜欢': 'xǐ huan',
    '朋友': 'péng you', '衣服': 'yī fu', '认识': 'rèn shi', '舒服': 'shū fu', '时候': 'shí hou',
    '休息': 'xiū xi', '漂亮': 'piào liang', '聪明': 'cōng ming', '东西': 'dōng xi', '知道': 'zhī dao',
    '名字': 'míng zi', '便宜': 'pián yi', '意思': 'yì si', '这个': 'zhè ge', '那个': 'nà ge',
    '晚上': 'wǎn shang', '觉得': 'jué de', '看看': 'kàn kan', '谢谢': 'xiè xie', '先生': 'xiān sheng',
    '很长': 'hěn cháng', '太长': 'tài cháng', '多长': 'duō cháng', '长时间': 'cháng shí jiān',
    '看中国': 'kàn zhōng guó', '还给': 'hái gěi', '还要': 'hái yào', '妹妹': 'mèi mei', '好好': 'hǎo hǎo',
    '谁': 'shéi', '都': 'dōu', '得到': 'dé dào', '还是': 'hái shi', '告诉': 'gào su', '眼睛': 'yǎn jing',
    '只喝': 'zhǐ hē', '只会': 'zhǐ huì', '只有': 'zhǐ yǒu', '只买': 'zhǐ mǎi', '只吃': 'zhǐ chī', '多了': 'duō le', '起来': 'qǐ lái', '高兴地': 'gāo xìng de', '认真地': 'rèn zhēn de', '慢慢地': 'màn màn de',
}
PROPER = ['中国', '北京', '上海', '越南', '汉语', '英语', '汉字']
ERHUA_HOSTS = set('哪这那点玩会块空事边下')
PUNCT_CHARS = set('.,?!:;')


def tone(syl):
    for ch in syl:
        for t, marks in enumerate(('āēīōūǖ', 'áéíóúǘ', 'ǎěǐǒǔǚ', 'àèìòùǜ'), 1):
            if ch in marks:
                return t
    return 0


def sentence_pinyin(zh: str, names=None) -> str:
    """names: proper names in the sentence; every syllable of a name is capitalised."""
    chars = list(zh)
    raw = pinyin(zh, style=Style.TONE, errors=lambda x: list(x), neutral_tone_with_five=False)
    # One entry per Han char; non-Han runs come back as single items, expand them.
    syl = []
    for (p,) in raw:
        if len(syl) < len(chars) and HAN.match(chars[len(syl)]):
            syl.append(p)
        else:
            syl.extend([None] * len(p))
    syl = syl[:len(chars)]
    text = ''.join(chars)
    for word, reading in sorted(WORDS.items(), key=lambda kv: -len(kv[0])):
        start = 0
        while (i := text.find(word, start)) >= 0:
            for k, r in enumerate(reading.split()):
                syl[i + k] = r
            start = i + len(word)
    for i, ch in enumerate(chars):
        prev = chars[i - 1] if i else ''
        nxt = chars[i + 1] if i + 1 < len(chars) else ''
        if ch == '得' and i > 0 and nxt != '到' and syl[i] != 'de' and text[i - 1:i + 1] != '觉得':
            syl[i] = 'de'
        if ch == '一' and syl[i]:
            nxt_syl = syl[i + 1] if i + 1 < len(chars) and syl[i + 1] else ''
            if prev and prev == nxt:
                syl[i] = 'yi'
            elif (prev and prev in '十第期') or nxt in '月号日' or not nxt_syl:
                syl[i] = 'yī'
            else:
                syl[i] = 'yí' if tone(nxt_syl) == 4 else 'yì'
        if ch == '不' and syl[i]:
            nxt_syl = syl[i + 1] if i + 1 < len(chars) and syl[i + 1] else ''
            if prev and prev == nxt and nxt_syl:
                syl[i] = 'bu'
            else:
                syl[i] = 'bú' if tone(nxt_syl) == 4 else 'bù'
    for word in names or ():
        start = 0
        while (i := text.find(word, start)) >= 0:
            for k in range(len(word)):
                if syl[i + k]:
                    syl[i + k] = syl[i + k][:1].upper() + syl[i + k][1:]
            start = i + len(word)
    for word in PROPER:
        start = 0
        while (i := text.find(word, start)) >= 0:
            syl[i] = syl[i][:1].upper() + syl[i][1:]
            start = i + len(word)
    out = []
    for i, ch in enumerate(chars):
        s = syl[i]
        if s is not None:
            if ch == '儿' and i > 0 and chars[i - 1] in ERHUA_HOSTS and out:
                out[-1] += 'r'
            else:
                out.append(s)
            continue
        p = PUNCT.get(ch, ch)
        if out and p in PUNCT_CHARS:
            out[-1] += p
        elif p == '"':
            out.append(p)
        elif p.strip() and p != '—':
            out.append(p)
    if names is not None:  # capitalise each sentence, not only the first
        for k in range(1, len(out)):
            if out[k - 1][-1:] in '.?!' and out[k][:1].isalpha():
                out[k] = out[k][:1].upper() + out[k][1:]
    text = ' '.join(out)
    text = re.sub(r'"\s+(\S)', r'"\1', text, count=1)  # opening quote hugs the next word
    text = re.sub(r'(\S)\s+"$', r'\1"', text)  # closing quote hugs the previous word
    return text[:1].upper() + text[1:]


def fills(p, gid):
    """(prompt, answer, wrong choices, Vietnamese) of each fill exercise."""
    for k, f in enumerate(p['fill'], 1):
        yield f if len(f) == 4 else (f[0], f[1], OPTIONS[f'{gid}-f{k}'], f[2])


def build():
    points = []
    levels = {1: list(grammar_hsk1.POINTS), 2: list(grammar_hsk2.POINTS)}
    for p in grammar_stories.POINTS:
        levels.setdefault(p['hsk'], []).append(p)
    for level, pts in sorted(levels.items()):
        for n, p in enumerate(pts, 1):
            gid = f'hsk{level}-{p["key"]}'
            exercises = []
            for k, (prompt, answer, wrong, vi) in enumerate(fills(p, gid), 1):
                assert '___' in prompt and answer, (gid, prompt)
                full = prompt.replace('___', answer)
                eid = f'{gid}-f{k}'
                assert len(set(wrong)) == 3 and answer not in wrong, (eid, wrong)
                exercises.append({'id': eid, 'type': 'fill', 'prompt': prompt, 'answer': answer,
                                  'options': wrong, 'vi': vi, 'pinyin': sentence_pinyin(full)})
            for k, (tokens, vi) in enumerate(p['order'], 1):
                toks = tokens.split('|')
                sent = ''.join(toks) + '。'
                exercises.append({'id': f'{gid}-o{k}', 'type': 'order', 'prompt': sent, 'answer': toks,
                                  'vi': vi, 'pinyin': sentence_pinyin(sent)})
            points.append({
                'id': gid,
                'hsk': level,
                'order': n,
                'title': p['title'],
                'pattern': p['pattern'],
                'explanation': p['explanation'],
                'examples': [{'zh': zh, 'pinyin': sentence_pinyin(zh), 'vi': vi, 'source': 'app'} for zh, vi in p['ex']],
                'exercises': exercises,
            })
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(points, f, ensure_ascii=False, indent=1)
    print(f'{len(points)} grammar points -> {OUT}', file=sys.stderr)
    return points


if __name__ == '__main__':
    pts = build()
    if '--print' in sys.argv:
        for p in pts:
            for e in p['examples']:
                print(e['zh'], '|', e['pinyin'])
            for e in p['exercises']:
                print('  ', e['prompt'], '|', e['pinyin'])
