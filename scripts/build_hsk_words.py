#!/usr/bin/env python3
"""Build public/data/hsk-words.json for HSK 3.0 levels 1-5.

Sources (downloaded into scripts/.cache, not committed):
- HSK 3.0 word lists + English (CC-CEDICT) + frequency:
  drkameleon/complete-hsk-vocabulary (MIT)
- Vietnamese meanings: ph0ngp/CVDICT (CC BY-SA 4.0)

Usage: python3 scripts/build_hsk_words.py
"""
import json
import os
import re
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, 'scripts', '.cache')
OUT = os.path.join(ROOT, 'public', 'data', 'hsk-words.json')
LEVELS = [1, 2, 3, 4, 5]

HSK_URL = 'https://raw.githubusercontent.com/drkameleon/complete-hsk-vocabulary/main/wordlists/exclusive/new/{}.json'
CVDICT_URL = 'https://raw.githubusercontent.com/ph0ngp/CVDICT/main/CVDICT.u8'

# Readings the learner should study for words with several pronunciations,
# chosen to match the HSK 3.0 syllabus usage. Key: hanzi -> numeric pinyin.
OVERRIDES = {
    '吧': 'ba5', '打': 'da3', '地': 'di4', '多少': 'duo1 shao5', '东西': 'dong1 xi5',
    '告诉': 'gao4 su5', '好吃': 'hao3 chi1', '号': 'hao4', '喝': 'he1', '和': 'he2',
    '会': 'hui4', '几': 'ji3', '家': 'jia1', '间': 'jian1', '见': 'jian4', '看': 'kan4',
    '考': 'kao3', '了': 'le5', '累': 'lei4', '没': 'mei2', '吗': 'ma5', '哪': 'na3',
    '那': 'na4', '那里': 'na4 li5', '女人': 'nv3 ren2', '跑': 'pao3', '起来': 'qi3 lai5',
    '少': 'shao3', '说': 'shuo1', '听': 'ting1', '行': 'xing2', '要': 'yao4', '页': 'ye4',
    '雨': 'yu3', '远': 'yuan3', '着': 'zhe5', '正': 'zheng4', '中': 'zhong1',
    '重': 'zhong4', '子': 'zi5', '比': 'bi3', '别': 'bie2', '差': 'cha4', '车': 'che1',
    '出来': 'chu1 lai2', '大学': 'da4 xue2', '地方': 'di4 fang5', '的': 'de5', '弟': 'di4',
    '都': 'dou1', '读': 'du2', '分': 'fen1', '干': 'gan4', '个': 'ge4', '给': 'gei3',
    '过': 'guo4', '还': 'hai2', '好': 'hao3', '教': 'jiao1', '里': 'li3', '呢': 'ne5',
    '女': 'nv3', '日': 'ri4', '上': 'shang4', '书': 'shu1', '西': 'xi1', '新': 'xin1',
    '这里': 'zhe4 li3', '啊': 'a5', '边': 'bian1', '便宜': 'pian2 yi5', '表': 'biao3',
    '才': 'cai2', '查': 'cha2', '场': 'chang3', '称': 'cheng1', '大门': 'da4 men2',
    '当': 'dang1', '当时': 'dang1 shi2', '倒': 'dao4', '得': 'de5', '东北': 'dong1 bei3',
    '东方': 'dong1 fang1', '度': 'du4', '发': 'fa1', '高中': 'gao1 zhong1', '更': 'geng4',
    '故事': 'gu4 shi5', '背': 'bei1', '数': 'shu4', '长': 'chang2', '空': 'kong1',
    '还是': 'hai2 shi5', '为': 'wei4', '应': 'ying1', '只': 'zhi3', '种': 'zhong3',
    '转': 'zhuan3', '卡': 'ka3', '鸡': 'ji1', '假': 'jia4', '觉': 'jiao4', '乐': 'le4', '便': 'bian4', '朝': 'chao2',
    '把': 'ba3', '调': 'diao4', '结实': 'jie1 shi5', '精神': 'jing1 shen2', '生意': 'sheng1 yi5',
    '大夫': 'dai4 fu5', '尽量': 'jin3 liang4', '处': 'chu4', '量': 'liang4', '落': 'luo4', '薄': 'bao2',
    '散': 'san4', '挑': 'tiao1', '折': 'zhe2', '圈': 'quan1', '将': 'jiang1', '弹': 'tan2', '答': 'da2',
    '得了': 'de2 le5', '传': 'chuan2', '合': 'he2', '亲': 'qin1', '系': 'xi4', '约': 'yue1', '强': 'qiang2',
    '胖': 'pang4', '厂': 'chang3', '板': 'ban3', '汤': 'tang1', '属': 'shu3', '压': 'ya1', '追': 'zhui1', '化': 'hua4',
}

JUNK = re.compile(
    r'^(surname|(old |archaic |unofficial |euphemistic )?variant of|used in|abbr\.|see |\(archaic\)|also pr\.|also written'
    r'|erhua variant|LT:|biến thể|dạng (cổ|khác) của|dùng trong|cũng đọc là|cũng viết là|viết tắt|xem |họ [A-ZĐ])', re.I)


def fetch(url, name):
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, name)
    if not os.path.exists(path):
        print('downloading', url, file=sys.stderr)
        urllib.request.urlretrieve(url, path)
    return path


def norm(numeric):
    return numeric.lower().replace('u:', 'v').replace('ü', 'v').strip()


def load_cvdict():
    d = {}
    with open(fetch(CVDICT_URL, 'CVDICT.u8'), encoding='utf-8') as f:
        for line in f:
            if line.startswith('#'):
                continue
            m = re.match(r'^(\S+) (\S+) \[([^\]]+)\] /(.*)/\s*$', line)
            if not m:
                continue
            _, simp, py, senses = m.groups()
            d.setdefault(simp, []).append((py, senses.split('/')))
    return d


def clean(senses, limit=3, max_len=90):
    out = []
    senses = [p for s in senses for p in s.split(';')]
    for s in senses:
        s = s.strip()
        if not s or s.startswith(('CL:', 'LT:')) or JUNK.match(s):
            continue
        s = re.sub(r'([\u3400-\u9fff]+)\|([\u3400-\u9fff]+)', r'\2', s)  # trad|simp -> simp
        s = re.sub(r'\[[a-zA-Z:0-9 ,]+\]', '', s)  # drop [pin1 yin1] cross refs
        s = re.sub(r'\s*\((LT|CL|Lượng từ):[^)]*\)', '', s)
        if re.match(r'^(Lượng từ|LT|CL):', s):
            continue
        s = re.sub(r'\s*\([^)]*(Đài Loan|Taiwan pr)[^)]*\)', '', s)
        s = s.replace('  ', ' ').strip()
        if s and s not in out:
            out.append(s)
        if len(out) >= limit:
            break
    text = '; '.join(out)
    if len(text) <= max_len:
        return text
    cut = text[:max_len].rsplit(';', 1)[0]
    return cut if ';' in text[:max_len] else text[:max_len].rsplit(' ', 1)[0] + '…'


def clean_list(senses, limit=6, max_len=70):
    """Separate meanings (each one short) for the numbered meaning list."""
    out = []
    for s in senses:
        one = clean([s], limit=1, max_len=max_len)
        if one and one not in out:
            out.append(one)
        if len(out) >= limit:
            break
    return out


def pick_form(word):
    forms = word['forms']
    want = OVERRIDES.get(word['simplified'])
    if want:
        matches = [f for f in forms if norm(f['transcriptions']['numeric']) == want]
        if matches:
            return max(matches, key=lambda f: (f['transcriptions']['numeric'][:1].islower(),
                                               len([m for m in f['meanings'] if not JUNK.match(m)])))
        print('override not found:', word['simplified'], want, file=sys.stderr)

    def score(f):
        py = f['transcriptions']['pinyin']
        means = [m for m in f['meanings'] if not JUNK.match(m)]
        return (0 if py[:1].isupper() else 1, len(means))
    return max(forms, key=score)


def vi_senses(cv, hanzi, numeric):
    """Raw CVDICT senses for the reading (or the first lowercase reading)."""
    entries = cv.get(hanzi, [])
    exact = [s for py, s in entries if norm(py) == numeric and py == py.lower()] or \
            [s for py, s in entries if norm(py) == numeric]
    for s in exact:
        if clean(s):
            return s
    for py, senses in entries:
        if py == py.lower() and clean(senses):
            return senses
    return []


def lookup_vi(cv, hanzi, numeric):
    return clean(vi_senses(cv, hanzi, numeric))


# Hand-checked meanings where the dictionary's first senses miss the HSK usage.
# hanzi -> (Vietnamese, English)
MEANING_FIX = {
    '把': ('cầm; nắm; (giới từ) đưa tân ngữ lên trước động từ; lượng từ: nắm, bó, vật có cán', 'to hold; (preposition marking the object); classifier for handfuls, things with handles'),
    '后': ('sau; phía sau; sau khi', 'after; behind; back'),
    '占': ('chiếm; chiếm giữ', 'to occupy; to take up'),
    '药': ('thuốc', 'medicine; drug'),
    '云': ('mây', 'cloud'),
    '本': ('quyển, cuốn (lượng từ cho sách); gốc; vốn', 'classifier for books; root; origin'),
    '包': ('túi; gói; bao; bọc', 'bag; package; to wrap'),
    '杯': ('cốc; chén; ly', 'cup; glass'),
    '比': ('so với; hơn (so sánh); so sánh', 'than (comparison); to compare'),
    '回': ('về; trở về; lần (lượng từ)', 'to return; to go back; time (classifier)'),
    '考': ('thi; kiểm tra', 'to take an exam; to test'),
    '里': ('trong; bên trong; dặm Trung Quốc (500 m)', 'inside; in; li (500 m)'),
    '卡': ('thẻ; tấm thiệp', 'card'),
    '当': ('làm; đảm nhiệm; khi; lúc', 'to be; to act as; when'),
    '刚': ('vừa mới; vừa đúng', 'just; just now; exactly'),
    '才': ('mới; vừa mới; tài năng', 'only then; just now; talent'),
    '店': ('cửa hàng; tiệm; quán', 'shop; store'),
    '表': ('đồng hồ đeo tay; bảng; biểu', 'watch; table; form'),
    '带': ('mang; đem theo; dẫn; dây đai', 'to bring; to take along; to lead; belt'),
    '干': ('làm; làm việc', 'to do; to work'),
    '老': ('già; cũ; lâu năm; (tiền tố) 老 + họ', 'old; long-standing; prefix before a surname'),
    '次': ('lần (lượng từ); thứ', 'time (classifier for occurrences); order'),
    '关': ('đóng; tắt; cửa ải; liên quan', 'to close; to turn off; to concern'),
    '封': ('bức, lá (lượng từ cho thư); phong; niêm phong', 'classifier for letters; to seal'),
    '跟': ('với; cùng; theo; gót chân', 'with; to follow; heel'),
    '话': ('lời nói; câu nói; ngôn ngữ', 'words; speech; language'),
    '节': ('tiết (học); ngày lễ; đốt, khớp', 'class period; festival; joint'),
    '场': ('trận, buổi (lượng từ); sân; bãi', 'classifier for events; field; ground'),
    '度': ('độ (nhiệt độ, góc); mức độ', 'degree; extent'),
    '位': ('vị (lượng từ lịch sự cho người); vị trí', 'polite classifier for people; position'),
    '面': ('mặt; bề mặt; mì sợi', 'face; surface; noodles'),
    '周': ('tuần; vòng; xung quanh', 'week; circle; around'),
    '克': ('gam (đơn vị khối lượng)', 'gram'),
    '男': ('nam; con trai; đàn ông', 'male; man'),
    '饭': ('cơm; bữa ăn', 'cooked rice; meal'),
    '鸡': ('gà', 'chicken'),
    '黄': ('màu vàng', 'yellow'),
    '绿': ('màu xanh lá', 'green'),
    '号': ('số; ngày (trong tháng); cỡ', 'number; date (day of month); size'),
    '只': ('chỉ; chỉ có; con (lượng từ cho động vật)', 'only; just; classifier for animals'),
}

# OCR/data glitches in the source pinyin.
PINYIN_FIX = {
    '笑话儿': 'xiào huar', '见过': 'jiàn guò', '有空儿': 'yǒu kòngr', '不一会儿': 'bù yī huìr', '这时候': 'zhè shí hou',
    '没法儿': 'méi fǎr', '名牌儿': 'míng páir', '有劲儿': 'yǒu jìnr', '胡同儿': 'hú tòngr', '小偷儿': 'xiǎo tōur',
    '能不能': 'néng bu néng', '电动车': 'diàn dòng chē', '眼里': 'yǎn li', '城里': 'chéng lǐ',
}

# Hand-written Vietnamese for HSK phrases that CVDICT does not list.
VI_EXTRA = {
    '车上': 'trên xe', '不太': 'không… lắm; không quá', '见过': 'đã từng gặp; đã thấy',
    '送到': 'đưa đến; gửi đến', '姓名': 'họ tên', '这时候': 'lúc này; khi đó',
    '干活儿': 'làm việc; làm việc chân tay', '快点儿': 'nhanh lên', '有空儿': 'rảnh; có thời gian rảnh',
    '一下儿': 'một chút; một lát (làm thử)', '一块儿': 'cùng nhau', '不一会儿': 'chẳng mấy chốc; một lát sau',
    '放到': 'đặt vào; để vào', '干吗': 'làm gì; tại sao', '纪录': 'kỷ lục; ghi chép', '能不能': 'có thể… không',
    '收看': 'xem (truyền hình)', '体检': 'khám sức khỏe', '眼里': 'trong mắt; theo cách nhìn của',
    '差一点儿': 'suýt nữa; gần như', '城里': 'trong thành phố; nội thành', '看成': 'coi là; xem như',
}


def stars(rank):
    # Spread over HSK 1-5 (about 17% / 23% / 25% / 20% / 15% of words per star).
    if not rank or rank >= 1_000_000:
        return 1
    for limit, s in ((1000, 5), (2500, 4), (5000, 3), (10000, 2)):
        if rank <= limit:
            return s
    return 1


def main():
    cv = load_cvdict()
    words, missing_vi, seen = [], [], set()
    for level in LEVELS:
        data = json.load(open(fetch(HSK_URL.format(level), f'hsk30-{level}.json'), encoding='utf-8'))
        for w in data:
            hanzi = w['simplified']
            if hanzi in seen:
                continue
            seen.add(hanzi)
            f = pick_form(w)
            numeric = norm(f['transcriptions']['numeric'])
            pinyin = f['transcriptions']['pinyin']
            if not pinyin[:1].isupper():
                pinyin = pinyin.lower()
            pinyin = re.sub(r' r$', 'r', pinyin)  # erhua: "hǎo wán r" -> "hǎo wánr"
            pinyin = PINYIN_FIX.get(hanzi, pinyin)
            raw = vi_senses(cv, hanzi, numeric)
            if not raw and hanzi.endswith('儿'):
                raw = vi_senses(cv, hanzi[:-1], numeric.rsplit(' ', 1)[0])
            vi = VI_EXTRA.get(hanzi) or clean(raw)
            senses = [x.strip() for x in VI_EXTRA[hanzi].split(';')] if hanzi in VI_EXTRA else clean_list(raw)
            en = clean(f['meanings'])
            if hanzi in MEANING_FIX:
                vi, en = MEANING_FIX[hanzi]
                senses = [x.strip() for x in vi.split(';')]
            if not senses and vi:
                senses = [vi]
            if not vi:
                missing_vi.append(hanzi)
            words.append({
                'id': f'hsk-{hanzi}',
                'hanzi': hanzi,
                'pinyin': pinyin,
                'meaningVi': vi,
                'meanings': [{'vi': m} for m in senses],
                'meaningEn': en,
                'hsk': level,
                'freq': stars(w.get('frequency')),
                'pos': w.get('pos', []),
                'classifiers': f.get('classifiers', []),
            })
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(words, f, ensure_ascii=False, separators=(',', ':'))
    print(f'{len(words)} words -> {OUT}; no Vietnamese for {len(missing_vi)}: {" ".join(missing_vi)}', file=sys.stderr)


if __name__ == '__main__':
    main()
