#!/usr/bin/env python3
"""Record stories that have no audio: python3 scripts/make_audio.py <id>...

Speaks every sentence of public/data/stories.json with the two voices of Andy's
own recordings and writes public/audio/<id>.<voice>.m4a and scripts/audio/<id>.json
in the same form as his files: sentences one after another, 0.6 s apart, with their
times by STT. Run build_stories.py afterwards. Needs `pip install edge-tts`, ffmpeg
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


async def record(story):
    lines = [x for s in story['sections'] for x in s['lines']]
    out = {'id': story['id'], 'title': story['topic'] + (f' {story["part"]}' if story.get('part') else ''),
           'lines': [{'stt': x['stt'], 'text': x['zh']} for x in lines], 'voices': {}}
    limit = asyncio.Semaphore(4)
    for key, voice in VOICES.items():
        parts = await asyncio.gather(*(say(x['zh'], voice, limit) for x in lines))
        silence, sound, times = bytes(2 * int(RATE * GAP)), bytearray(), []
        for x, p in zip(lines, parts):
            start = len(sound) / 2 / RATE
            sound += p
            times.append({'stt': x['stt'], 'start': round(start, 3), 'end': round(len(sound) / 2 / RATE, 3)})
            sound += silence
        file = f'{story["id"]}.{key}.m4a'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ac', '1', '-ar', str(RATE), '-i', '-', '-c:a', 'aac', '-b:a', '64k',
                        '-movflags', '+faststart', os.path.join(ROOT, 'public', 'audio', file)], input=bytes(sound), check=True)
        out['voices'][key] = {'voice': voice, 'file': file, 'duration': round(len(sound) / 2 / RATE, 3), 'lines': times}
        print(file, len(lines), 'sentences', round(len(sound) / 2 / RATE), 's', flush=True)
    with open(os.path.join(ROOT, 'scripts', 'audio', story['id'] + '.json'), 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)


def main():
    stories = {s['id']: s for s in json.load(open(os.path.join(ROOT, 'public', 'data', 'stories.json'), encoding='utf-8'))}
    for sid in sys.argv[1:]:
        asyncio.run(record(stories[sid]))


if __name__ == '__main__':
    main()
