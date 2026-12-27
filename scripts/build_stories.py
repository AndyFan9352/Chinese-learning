#!/usr/bin/env python3
"""Build public/data/stories.json from scripts/stories/*.json.

Each file holds the rows of one tab of Andy's lesson sheet as they are:
[time, 汉字, pinyin, nghĩa]. A row with only its first cell filled is a section
title; the last two sections are "Ngữ pháp cần nhớ" and "Từ khóa trong bài".
STORIES gives each tab its place in the list, its level and the app's grammar
point for every row of its grammar section, in order.

The first cell of a sentence is its time in the older sheets and its STT in the
newer ones; sentences without an STT are numbered from 1.

Recorded audio: put public/audio/<id>.<voice>.m4a and its scripts/audio/<id>.json
(sentence times by STT) in place and run this script. Every story that has such a
JSON gets its audio, the others are read by the phone's voice. The script stops
when the files, numbers, texts or times do not agree.
"""
import hashlib
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(os.path.dirname(HERE), 'public', 'data')
AUDIO = os.path.join(os.path.dirname(HERE), 'public', 'audio')
HAN = re.compile(r'[\u4e00-\u9fff]')

sys.path.insert(0, HERE)
from build_drills import load_levels, py  # noqa: E402

# In list order: easier stories first.
STORIES = [
    dict(id='nha-toi', title='我的家', topic='Nhà của tôi', hsk=1, grammar=[
        'hsk1-zai', 'hsk1-bu-tai', 'hsk1-you', 'hsk1-de-poss', 'hsk1-you', 'hsk1-you', 'hsk1-bu-mei', 'hsk1-zai', 'hsk1-zai',
        'hsk1-ye-dou', 'hsk1-ye-dou', 'hsk1-ji-duoshao']),
    dict(id='ban-toi', title='我的朋友', topic='Bạn của tôi', hsk=1, grammar=[
        'hsk1-jiao-sui', 'hsk1-jiao-sui', 'hsk1-shi', 'hsk2-zui-geng', 'hsk1-zai', 'hsk1-xihuan', 'hsk1-hui-neng', 'hsk2-de-shihou',
        'hsk2-de-complement', 'hsk2-result-comp', 'hsk1-yiqi', 'hsk1-jiao-sui']),
    dict(id='cuoi-tuan-1', title='我的周末', topic='Cuối tuần của tôi', part=1, hsk=1, grammar=[
        'hsk2-xian-zai', 'hsk1-ye-dou', 'hsk2-gei-dui-gen', 'hsk1-zai', 'hsk1-bu-tai', 'hsk2-keshi', 'hsk1-you-de', 'hsk1-date-time']),
    dict(id='cuoi-tuan-2', title='我的周末', topic='Cuối tuần của tôi', part=2, hsk=1, grammar=[
        'hsk1-xiang-yao', 'hsk1-duoshaoqian', 'hsk1-measure', 'hsk2-xian-zai', 'hsk1-ye-dou', 'hsk1-yiqi', 'hsk1-shenme',
        'hsk1-de-poss']),
    dict(id='buoi-sang', title='我的早上', topic='Buổi sáng của tôi', hsk=2, grammar=[
        'hsk1-shi', 'hsk1-time-order', 'hsk1-bu-tai', 'hsk1-xiang-yao', 'hsk2-result-comp', 'hsk2-xian-zai', 'hsk1-hui-neng',
        'hsk1-ye-dou', 'hsk2-zhi', 'hsk2-de-complement', 'hsk1-le-done', 'hsk1-haishi', 'hsk2-result-comp', 'hsk2-ruguo']),
    dict(id='hoa-qua', title='我喜欢的水果和茶', topic='Hoa quả và đồ uống tôi thích', hsk=2, grammar=[
        'hsk1-yixia', 'hsk2-yi-jiu', 'hsk2-gei-dui-gen', 'hsk2-ruguo', 'hsk2-yinwei', 'hsk1-bu-tai', 'hsk2-yibian', 'hsk2-zui-geng',
        'hsk2-yihou', 'hsk2-xian-zai', 'hsk1-yixia', 'hsk2-result-comp', 'hsk2-de-shihou', 'hsk2-v-duo-le', 'hsk1-hui-neng',
        'hsk2-zhi', 'hsk2-you-you', 'hsk1-tai-le', 'hsk1-haishi']),
    dict(id='mon-an-1', title='我喜欢吃的东西', topic='Món ăn tôi thích', part=1, hsk=2, grammar=[
        'hsk2-zui-geng', 'hsk2-yinwei', 'hsk1-youshihou', 'hsk1-ye-dou', 'hsk1-bu-tai', 'hsk2-de-shihou', 'hsk2-shi-de',
        'hsk1-tai-le']),
    dict(id='mon-an-2', title='我喜欢吃的东西', topic='Món ăn tôi thích', part=2, hsk=2, grammar=[
        'hsk2-de-complement', 'hsk2-bi', 'hsk2-suiran', 'hsk2-zai-you', 'hsk2-yibian', 'hsk2-gei-dui-gen', 'hsk2-yihou', 'hsk2-biru']),
    dict(id='nha-hang', title='去饭店吃饭', topic='Đi ăn ở nhà hàng', hsk=2, grammar=[
        'hsk1-yixia', 'hsk1-v-bu-v', 'hsk1-ba', 'hsk2-jiu-cai', 'hsk2-jiu-cai', 'hsk1-you-de', 'hsk2-zui-geng', 'hsk2-yibian',
        'hsk2-duration', 'hsk1-youshihou', 'hsk2-erqie', 'hsk2-yinggai', 'hsk2-de-shihou', 'hsk2-zhi', 'hsk1-v-bu-v', 'hsk2-guo']),
    dict(id='sieu-thi', title='去商店买东西', topic='Đi siêu thị mua đồ', hsk=2, grammar=[
        'hsk1-bu-mei', 'hsk1-yixia', 'hsk2-jiu-cai', 'hsk1-xiang-yao', 'hsk1-you', 'hsk1-you', 'hsk1-duoshaoqian', 'hsk2-youdianr',
        'hsk2-youdianr', 'hsk2-zhe', 'hsk2-bi', 'hsk2-keshi', 'hsk2-zai-you', 'hsk2-yigong', 'hsk2-yiding', 'hsk2-de-complement']),
    dict(id='troi-mua-1', title='我喜欢下雨天', topic='Tôi thích trời mưa', part=1, hsk=3, grammar=[
        'hsk2-de-shihou', 'hsk2-zui-geng', 'hsk2-yinwei', 'hsk2-yibian', 'hsk2-yihou', 'hsk3-rang', 'hsk2-ruguo', 'hsk2-huozhe']),
    dict(id='troi-mua-2', title='我喜欢下雨天', topic='Tôi thích trời mưa', part=2, hsk=3, grammar=[
        'hsk2-bi', 'hsk2-yijing', 'hsk1-le-done', 'hsk2-duration', 'hsk2-zhe', 'hsk3-zongshi', 'hsk2-ruguo', 'hsk1-buyong']),
    dict(id='troi-mua-3', title='我喜欢下雨天', topic='Tôi thích trời mưa', part=3, hsk=3, grammar=[
        'hsk3-buzhi', 'hsk3-rang', 'hsk3-zonghui', 'hsk1-ye-dou', 'hsk2-de-shihou', 'hsk1-buyong', 'hsk4-buguan', 'hsk1-yixia']),
    dict(id='mua-quan-ao-1', title='买衣服', topic='Đi mua quần áo', part=1, hsk=3, grammar=[
        'hsk1-xiang-yao', 'hsk2-you-you', 'hsk3-bijiao', 'hsk1-haishi', 'hsk1-ye-dou', 'hsk1-juede', 'hsk1-yixia', 'hsk1-v-bu-v']),
    dict(id='mua-quan-ao-2', title='买衣服', topic='Đi mua quần áo', part=2, hsk=3, grammar=[
        'hsk2-youdianr', 'hsk2-youdianr', 'hsk1-v-bu-v', 'hsk2-result-comp', 'hsk1-tai-le', 'hsk2-meiyou-yiyang', 'hsk2-xian-zai',
        'hsk3-v-qilai']),
    dict(id='mua-quan-ao-3', title='买衣服', topic='Đi mua quần áo', part=3, hsk=3, grammar=[
        'hsk2-zhi', 'hsk2-yiwei', 'hsk3-bijiao', 'hsk2-youdianr', 'hsk2-ruguo', 'hsk2-yinggai', 'hsk1-xiang-yao', 'hsk4-dazhe']),
    dict(id='mua-quan-ao-4', title='买衣服', topic='Đi mua quần áo', part=4, hsk=3, grammar=[
        'hsk2-yigong', 'hsk4-dazhe', 'hsk3-fanwen', 'hsk2-hai-mei', 'hsk1-haishi', 'hsk6-yaobu', 'hsk1-yixia', 'hsk2-you-you']),
    dict(id='suc-khoe-1', title='身体健康', topic='Sức khỏe', part=1, hsk=3, grammar=[
        'hsk2-yibian', 'hsk5-chayidian', 'hsk2-yuelaiyue', 'hsk2-bi', 'hsk2-yihou', 'hsk2-zhi', 'hsk3-yidian-ye-bu',
        'hsk4-shijian-xialai']),
    dict(id='suc-khoe-2', title='身体健康', topic='Sức khỏe', part=2, hsk=3, grammar=[
        'hsk2-chule', 'hsk2-tebie-shi', 'hsk2-yinwei', 'hsk5-de-buxing', 'hsk2-zhe', 'hsk3-yue-yue', 'hsk5-de-buxing',
        'hsk4-shijian-xialai']),
    dict(id='suc-khoe-3', title='身体健康', topic='Sức khỏe', part=3, hsk=3, grammar=[
        'hsk3-dui-laishuo', 'hsk2-yi-jiu', 'hsk2-de-shihou', 'hsk3-ba-zi', 'hsk2-yinggai', 'hsk2-bushi-dou', 'hsk2-meiyou-yiyang',
        'hsk2-yihou']),
    dict(id='suc-khoe-4', title='身体健康', topic='Sức khỏe', part=4, hsk=3, grammar=[
        'hsk3-shenme-dou', 'hsk3-keneng-buyu', 'hsk3-zhihao', 'hsk2-suiran', 'hsk2-jiu-cai', 'hsk2-gei-dui-gen', 'hsk4-bu-zenme',
        'hsk4-shuodao']),
    dict(id='suc-khoe-5', title='身体健康', topic='Sức khỏe', part=5, hsk=3, grammar=[
        'hsk1-yixia', 'hsk3-rang', 'hsk2-gei-dui-gen', 'hsk2-haoxiang', 'hsk2-meiyou-yiyang', 'hsk2-youdianr', 'hsk2-gei-dui-gen',
        'hsk2-zai-you']),
    dict(id='suc-khoe-6', title='身体健康', topic='Sức khỏe', part=6, hsk=3, grammar=[
        'hsk1-qing', 'hsk2-direction-comp', 'hsk1-yong', 'hsk1-xiang-yao', 'hsk1-xiang-yao', 'hsk2-duo-shao-v', 'hsk3-weile',
        'hsk2-biru']),
    dict(id='pho-an-sang-1', title='早餐街', topic='Phố ăn sáng', part=1, hsk=4, grammar=[
        'hsk2-de-complement', 'hsk1-le-done', 'hsk2-hai-mei', 'hsk1-yixia', 'hsk1-you', 'hsk2-you-you', 'hsk2-youdianr', 'hsk2-keshi',
        'hsk1-zenme', 'hsk2-zhiyao', 'hsk1-v-bu-v', 'hsk2-yigong']),
    dict(id='pho-an-sang-2', title='早餐街', topic='Phố ăn sáng', part=2, hsk=4, grammar=[
        'hsk2-gang', 'hsk1-duoshaoqian', 'hsk2-shi-de', 'hsk2-xiang-yiyang', 'hsk2-zai-you', 'hsk1-v-bu-v', 'hsk2-duo-shao-v',
        'hsk1-bu-tai', 'hsk2-na-jiu', 'hsk2-de-complement', 'hsk3-keneng-buyu', 'hsk3-weile']),
    dict(id='pho-an-sang-3', title='早餐街', topic='Phố ăn sáng', part=3, hsk=4, grammar=[
        'hsk2-ci-bian', 'hsk1-yixia', 'hsk3-yidian-ye-bu', 'hsk3-v-zai', 'hsk4-kanlai', 'hsk2-yijing', 'hsk2-erqie', 'hsk4-genju',
        'hsk2-result-comp', 'hsk2-meiyou-yiyang', 'hsk1-qing', 'hsk7-chen']),
    dict(id='pho-an-sang-4', title='早餐街', topic='Phố ăn sáng', part=4, hsk=4, grammar=[
        'hsk2-zui-geng', 'hsk1-qing', 'hsk1-duoshaoqian', 'hsk1-ji-duoshao', 'hsk1-you', 'hsk1-hui-neng', 'hsk2-direction-comp',
        'hsk2-yao-le', 'hsk1-duoshaoqian', 'hsk2-yigong', 'hsk1-buyong']),
    dict(id='khong-ruc-ro-1', title='不耀眼的人生', topic='Không rực rỡ', part=1, hsk=5, grammar=[
        'hsk2-ruguo', 'hsk2-bushi-dou', 'hsk3-bingbu', 'hsk3-zhiyou-cai', 'hsk5-suizhe', 'hsk1-de-trang', 'hsk3-rang', 'hsk5-lingren']),
    dict(id='khong-ruc-ro-2', title='不耀眼的人生', topic='Không rực rỡ', part=2, hsk=5, grammar=[
        'hsk3-bingbu', 'hsk3-wangwang', 'hsk4-que', 'hsk6-zuyi', 'hsk1-de-poss', 'hsk3-zongshi', 'hsk4-buguo-shi', 'hsk2-de-shihou']),
    dict(id='khong-ruc-ro-3', title='不耀眼的人生', topic='Không rực rỡ', part=3, hsk=5, grammar=[
        'hsk3-you-jueding', 'hsk4-zaiyu', 'hsk3-conglai-bu', 'hsk1-yong', 'hsk6-zhongjiang', 'hsk3-zhidao', 'hsk2-de-complement',
        'hsk2-na-jiu']),
]


# Slips in the sheet, corrected here so its rows stay as Andy wrote them.
ZH_TYPOS = [('喉哙', '喉咙'), ('都试看看', '都试试看'), ('好嘻', '好嘞')]
PINYIN_TYPOS = [
    ('chúfwáng', 'chúfáng'), ('yīchuàn', 'yīyuàn'), ('yīgyuàn', 'yīyuàn'), ('dǎzé', 'dǎzhé'), ('Dǎbiāo', 'Dǎbāo'), ('dǎbiāo', 'dǎbāo'),
    ('gǎbiàn', 'gǎibiàn'), ('shuìzáo', 'shuìzháo'), ('xiàzhe', 'xiàozhe'), ('chàbudē', 'chàbuduō'),
    ('Měntiān', 'Měitiān'), ('yīnyè', 'yīnyuè'), ('dōu bú zuò', 'dōu bù zuò'),
]
# Readings of key words that pypinyin or the word list gets wrong.
READINGS = {
    '多少钱': 'duō shao qián', '小姑娘': 'xiǎo gū niang', '嘴巴甜': 'zuǐ ba tián', '炸': 'zhá', '馅儿': 'xiànr', '豆腐脑': 'dòu fu nǎo',
    '热干面': 'rè gān miàn', '芝麻酱': 'zhī ma jiàng', '空座位': 'kòng zuò wèi', '靠窗户': 'kào chuāng hu', '煎饼果子': 'jiān bing guǒ zi',
    '喉咙': 'hóu lóng',
}


def fix_pinyin(p):
    for wrong, right in PINYIN_TYPOS:
        p = p.replace(wrong, right)
    return p


def full_width(zh):
    """The sheet mixes half-width marks into Chinese text."""
    for wrong, right in ZH_TYPOS:
        zh = zh.replace(wrong, right)
    zh = zh.translate(str.maketrans({',': '，', '?': '？', '!': '！', ':': '：', ';': '；'}))
    zh = re.sub(r'"([^"]*)"', r'“\1”', zh)
    # A quotation that runs over several rows leaves one mark in a row.
    return re.sub(r'"(?=.)', '“', zh).replace('"', '”')


def check_pinyin(zh, pinyin, where):
    """Word-spaced pinyin: count vowel groups roughly to catch a line that does not belong."""
    han = len(HAN.findall(zh))
    vowels = len(re.findall(r'[aāáǎàeēéěèiīíǐìoōóǒòuūúǔùüǖǘǚǜ]+|\bn?g\b', pinyin.lower()))
    if not han * 0.6 <= vowels <= han * 1.1 + 1:
        print(f'  check pinyin {where}: {zh} | {pinyin}')


def split_word(row):
    """ "红、黄、绿" and "深 / 浅" are several words in one row."""
    row = [c.replace('lại (đã / sẽ)', 'lại (đã xảy ra) / lại (sẽ xảy ra)') for c in row]
    parts = [[p.strip() for p in re.split(r'[、,/]', c)] for c in row]
    return list(zip(*parts)) if len(parts[0]) > 1 and len({len(p) for p in parts}) == 1 else [tuple(row)]


def syllables(hanzi, pinyin, known):
    """One syllable per character, as the app needs to colour tones: "cháng cháng"."""
    out = READINGS.get(hanzi) or known.get(hanzi) or py(hanzi, [])[0].lower()
    if out.replace(' ', '') != pinyin.replace(' ', '').lower():
        print(f'  pinyin of {hanzi}: sheet {pinyin}, app {out}')
    return out


def story_audio(sid, lines):
    """The recorded voices of a story: file and [start, end] of every sentence by STT."""
    path = os.path.join(HERE, 'audio', sid + '.json')
    if not os.path.exists(path):
        return None
    d = json.load(open(path, encoding='utf-8'))
    assert d['id'] == sid, f'{path}: id is {d["id"]}'
    texts = {x['stt']: full_width(x['text']) for x in d['lines']}
    assert texts == {x['stt']: x['zh'] for x in lines}, f'{sid}: STT or text differs between the audio and the sheet'
    out = {}
    for voice, v in d['voices'].items():
        file = os.path.join(AUDIO, v['file'])
        assert os.path.exists(file), f'{sid}: {v["file"]} is missing'
        times = {x['stt']: [x['start'], x['end']] for x in v['lines']}
        assert len(times) == len(v['lines']) and times.keys() == texts.keys(), f'{sid} {voice}: STT differs'
        order = sorted(times.values())
        assert order[0][0] >= 0 and all(a < b for a, b in order), f'{sid} {voice}: a sentence ends before it starts'
        assert all(a[1] <= b[0] for a, b in zip(order, order[1:])), f'{sid} {voice}: sentences overlap'
        assert order[-1][1] <= v['duration'] + 0.1, f'{sid} {voice}: times run past the end of the audio'
        # The hash makes phones fetch a replaced file again.
        digest = hashlib.sha256(open(file, 'rb').read()).hexdigest()[:8]
        out[voice] = {'file': f'audio/{v["file"]}?v={digest}', 'times': times}
    return out


def build(meta, word_ids, points, known):
    rows = json.load(open(os.path.join(HERE, 'stories', meta['id'] + '.json'), encoding='utf-8'))
    sections, numbers = [], []
    for r in rows:
        if not r[1]:
            sections.append((r[0], []))
        else:
            sections[-1][1].append([r[1], fix_pinyin(r[2]), r[3]])
            if r[0].isdigit():
                numbers.append(int(r[0]))
    *text, (_, grammar), (_, words) = sections
    assert sections[-2][0] == 'Ngữ pháp cần nhớ' and sections[-1][0] == 'Từ khóa trong bài', meta['id']
    out = {k: v for k, v in meta.items() if k != 'grammar'}
    out['sections'] = []
    for title, lines in text:
        out['sections'].append({'title': title, 'lines': [{'zh': full_width(z), 'pinyin': p, 'vi': v} for z, p, v in lines]})
        for z, p, _ in lines:
            check_pinyin(z, p, meta['id'])
    lines = [x for s in out['sections'] for x in s['lines']]
    assert not numbers or len(numbers) == len(set(numbers)) == len(lines), f'{meta["id"]}: STT missing or repeated'
    for x, stt in zip(lines, numbers or range(1, len(lines) + 1)):
        x['stt'] = stt
    audio = story_audio(meta['id'], lines)
    if audio:
        out['audio'] = audio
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
            hanzi = full_width(hanzi)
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
    for f in os.listdir(os.path.join(HERE, 'audio')):
        assert f[:-5] in {m['id'] for m in STORIES}, f'audio for unknown story: {f}'
    out = [build(m, word_ids, points, load_levels()[1]) for m in STORIES]
    json.dump(out, open(os.path.join(DATA, 'stories.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    for s in out:
        print(s['id'], sum(len(x['lines']) for x in s['sections']), 'lines,', len(s['words']), 'words,', 'not in HSK list:', ' '.join(w['hanzi'] for w in s['words'] if 'wordId' not in w), '| no line:', ' '.join(w['hanzi'] for w in s['words'] if 'line' not in w))


if __name__ == '__main__':
    main()
