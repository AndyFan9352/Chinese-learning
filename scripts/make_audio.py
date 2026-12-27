#!/usr/bin/env python3
"""Record lessons that have no audio: python3 scripts/make_audio.py <story id> | <folder>/<lesson id>...

Speaks every sentence of a story (both voices of Andy's own recordings) or of a
lesson (the female one, numbered from 1; folders listen, cloze, reading, speak) and
writes the m4a files under public/audio and their JSON under scripts/audio in the
same form as his files: sentences one after another, 0.6 s apart, with their times
by STT. Run the build script of that kind of lesson afterwards. Needs `pip install edge-tts`, ffmpeg
and access to speech.platform.bing.com.
"""
import asyncio
import json
import os
import subprocess
import sys

import certifi

# Behind a proxy with its own certificate, trust the bundle named in SSL_CERT_FILE.
if os.environ.get('SSL_CERT_FILE'):
    certifi.where = lambda: os.environ['SSL_CERT_FILE']
import edge_tts  # noqa: E402

from recorded import speak_texts  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VOICES = {'female': 'zh-CN-XiaoxiaoNeural', 'male': 'zh-CN-YunxiNeural'}
RATE = 24000
GAP = 0.6


async def say(text, voice, limit):
    """One sentence as raw 16-bit samples."""
    for attempt in range(4):
        try:
            async with limit:
                talk = edge_tts.Communicate(text, voice, proxy=os.environ.get('HTTPS_PROXY'))
                mp3 = b''.join([c['data'] async for c in talk.stream() if c['type'] == 'audio'])
            assert mp3, 'no sound'
            return subprocess.run(['ffmpeg', '-v', 'error', '-i', '-', '-f', 's16le', '-ac', '1', '-ar', str(RATE), '-'],
                                  input=mp3, capture_output=True, check=True).stdout
        except Exception as e:
            if attempt == 3:
                raise RuntimeError(f'{voice}: {text}') from e
            await asyncio.sleep(2 ** attempt)


async def record(lesson, folder, voices):
    lines = lesson['lines']
    out = {'id': lesson['id'], 'title': lesson['title'], 'lines': [{'stt': n, 'text': zh} for n, zh in lines], 'voices': {}}
    limit = asyncio.Semaphore(4)
    for key in voices:
        voice = VOICES[key]
        parts = await asyncio.gather(*(say(zh, voice, limit) for _, zh in lines))
        silence, sound, times = bytes(2 * int(RATE * GAP)), bytearray(), []
        for (n, _), p in zip(lines, parts):
            start = len(sound) / 2 / RATE
            sound += p
            times.append({'stt': n, 'start': round(start, 3), 'end': round(len(sound) / 2 / RATE, 3)})
            sound += silence
        file = f'{lesson["id"]}.{key}.m4a'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ac', '1', '-ar', str(RATE), '-i', '-', '-c:a', 'aac', '-b:a', '64k',
                        '-movflags', '+faststart', os.path.join(ROOT, 'public', 'audio', folder, file)], input=bytes(sound), check=True)
        out['voices'][key] = {'voice': voice, 'file': file, 'duration': round(len(sound) / 2 / RATE, 3), 'lines': times}
        print(file, len(lines), 'sentences', round(len(sound) / 2 / RATE), 's', flush=True)
    with open(os.path.join(ROOT, 'scripts', 'audio', folder, lesson['id'] + '.json'), 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)


def lessons():
    """Every lesson that can be recorded: id -> (lesson, folder, voices)."""
    load = lambda name: json.load(open(os.path.join(ROOT, 'public', 'data', name), encoding='utf-8'))  # noqa: E731
    out = {}
    for s in load('stories.json'):
        title = s['topic'] + (f' {s["part"]}' if s.get('part') else '')
        out[s['id']] = {'id': s['id'], 'title': title, 'lines': [(x['stt'], x['zh']) for q in s['sections'] for x in q['lines']]}, '', ['female', 'male']
    def add(folder, lid, title, texts):
        out[f'{folder}/{lid}'] = {'id': lid, 'title': title, 'lines': list(enumerate(texts, 1))}, folder, ['female']
    for d in load('hsk-listening.json'):
        add('listen', d['id'], d['topic'], [x['zh'] for x in d['items']])
    for d in load('hsk-cloze.json'):
        add('cloze', d['id'], d['topic'], [x['before'] + x['answer'] + x['after'] for x in d['items']])
    for d in load('hsk-readings.json'):
        add('reading', d['id'], d['topic'], [x['zh'] for x in d['lines']])
    for d in load('speaking.json'):
        add('speak', d['id'], d['topic'], speak_texts(d))
    return out


def main():
    known = lessons()
    for sid in sys.argv[1:]:
        asyncio.run(record(*known[sid]))


if __name__ == '__main__':
    main()
