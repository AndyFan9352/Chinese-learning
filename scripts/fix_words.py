#!/usr/bin/env python3
"""Correct words in public/data/hsk-words.json whose first dictionary sense is not
the everyday one. Run after build_hsk_words.py; safe to run again."""
import json
import os

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'data', 'hsk-words.json')
# Everyday meaning to put first.
FIRST = {'咸': 'mặn', '挺': 'khá, rất', '深': 'sâu; đậm (màu)', '闻': 'ngửi', '套': 'bộ, căn (lượng từ)', '装': 'đựng, xếp vào; giả vờ'}

words = json.load(open(OUT, encoding='utf-8'))
for w in words:
    vi = FIRST.get(w['hanzi'])
    if vi and w['meanings'][0]['vi'] != vi:
        w['meanings'] = [{'vi': vi}] + w['meanings']
        w['meaningVi'] = f"{vi}; {w['meaningVi']}"
    if w['hanzi'] == '切':  # the verb qiē, not the adverb qiè
        w.update(pinyin='qiē', meaningVi='cắt; thái', meanings=[{'vi': 'cắt, thái'}], meaningEn='to cut; to slice', pos=['v'], examples=[
            {'zh': '请把苹果切成两半。', 'pinyin': 'Qǐng bǎ píng guǒ qiē chéng liǎng bàn.', 'source': 'app', 'vi': 'Hãy cắt quả táo làm đôi.', 'en': 'Please cut the apple in half.', 'viBy': 'claude'}])
json.dump(words, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
