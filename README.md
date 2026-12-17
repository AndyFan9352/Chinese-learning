# Học tiếng Trung

Personal Chinese (HSK 3.0) self-study PWA. Vietnamese UI. Runs fully in the browser (IndexedDB), deployed free on GitHub Pages.

Stack: React + Vite + TypeScript + Tailwind + Dexie, FSRS, Hanzi Writer, Web Speech API (zh-CN).

## Develop

```
npm install
npm run dev
```

Pushing to `main` builds and deploys to GitHub Pages via `.github/workflows/deploy.yml`.

## Content

Built-in HSK 1–2 words and grammar live in `public/data/` (see `public/data/LICENSE-DATA.md`).
To rebuild them (needs Python 3 and `pip install pypinyin`):

```
python3 scripts/build_hsk_words.py   # word list + Vietnamese/English meanings
python3 scripts/build_examples.py    # Tatoeba example sentences
python3 scripts/build_grammar.py     # grammar points
```

After changing the data, bump `CONTENT_VERSION` in `src/db/seed.ts`.
