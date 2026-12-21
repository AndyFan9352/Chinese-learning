# Data sources and licenses

`hsk-words.json`, `hsk-grammar.json` and `hsk-readings.json` are built by the scripts in `scripts/`.

| Data | Source | License |
| --- | --- | --- |
| HSK 3.0 word lists (levels 1–5), frequency ranks | [complete-hsk-vocabulary](https://github.com/drkameleon/complete-hsk-vocabulary), [elkmovie/hsk30](https://github.com/elkmovie/hsk30) | MIT |
| English meanings | [CC-CEDICT](https://www.mdbg.net/chinese/dictionary?page=cc-cedict) | CC BY-SA 4.0 |
| Vietnamese meanings | [CVDICT](https://github.com/ph0ngp/CVDICT) by Phong Phan | CC BY-SA 4.0 |
| Example sentences with `source: "tatoeba:<id>"` | [Tatoeba](https://tatoeba.org) (sentence id links to the original) | CC BY 2.0 FR |
| Grammar points, hand-written meanings, examples with `source: "app"` | Written for this app | CC BY-SA 4.0 |
| Vietnamese translations of example sentences (`viBy: "claude"`) | Written for this app | CC BY-SA 4.0 |
| Reading lessons (`hsk-readings.json`) | Original passages written for this app; topics follow a common HSK 1–2 syllabus order | CC BY-SA 4.0 |

Because the word data adapts CC BY-SA material, `hsk-words.json` is shared under CC BY-SA 4.0.
Sentence pinyin is generated automatically with pypinyin and may contain errors.

`public/strokes/*.json` (stroke order) come from [hanzi-writer-data](https://github.com/chanind/hanzi-writer-data),
derived from [Make Me a Hanzi](https://github.com/skishore/makemeahanzi), under the Arphic Public License
(see `public/strokes/ARPHICPL.TXT`). Regenerate with `node scripts/copy_strokes.mjs`.
