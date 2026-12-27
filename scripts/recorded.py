"""Ties recordings to lessons: public/audio/<folder>/<id>.<voice>.m4a with scripts/audio/<folder>/<id>.json."""
import hashlib
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
AUDIO = os.path.join(os.path.dirname(HERE), 'public', 'audio')


def speak_texts(les):
    """What is read aloud in a speaking topic, in order: conversations, each word with its example, grammar
    examples. The app counts the same way (speakTexts in src/db/speaking.ts)."""
    return [x['zh'] for c in les['conversations'] for x in c['lines']] + \
        [z for w in les['words'] for z in (w['hanzi'], w['example']['zh'])] + \
        [e['zh'] for g in les['grammar'] for e in g['examples']]


def numbered(texts):
    return [{'stt': n, 'zh': zh} for n, zh in enumerate(texts, 1)]


def recorded(sid, lines, folder='', clean=str):
    """The voices of a lesson: file and [start, end] of every sentence by STT; None when it has no recording."""
    path = os.path.join(HERE, 'audio', folder, sid + '.json')
    if not os.path.exists(path):
        return None
    d = json.load(open(path, encoding='utf-8'))
    assert d['id'] == sid, f'{path}: id is {d["id"]}'
    texts = {x['stt']: clean(x['text']) for x in d['lines']}
    assert texts == {x['stt']: x['zh'] for x in lines}, f'{sid}: STT or text differs between the audio and the lesson'
    out = {}
    for voice, v in d['voices'].items():
        file = os.path.join(AUDIO, folder, v['file'])
        assert os.path.exists(file), f'{sid}: {v["file"]} is missing'
        times = {x['stt']: [x['start'], x['end']] for x in v['lines']}
        assert len(times) == len(v['lines']) and times.keys() == texts.keys(), f'{sid} {voice}: STT differs'
        order = sorted(times.values())
        assert order[0][0] >= 0 and all(a < b for a, b in order), f'{sid} {voice}: a sentence ends before it starts'
        assert all(a[1] <= b[0] for a, b in zip(order, order[1:])), f'{sid} {voice}: sentences overlap'
        assert order[-1][1] <= v['duration'] + 0.1, f'{sid} {voice}: times run past the end of the audio'
        # The hash makes phones fetch a replaced file again.
        digest = hashlib.sha256(open(file, 'rb').read()).hexdigest()[:8]
        out[voice] = {'file': f'audio/{folder and folder + "/"}{v["file"]}?v={digest}', 'times': times}
    return out
