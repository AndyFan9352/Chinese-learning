// Which grammar points belong to a word: the word is part of the structure, the
// structure appears in the word's own example sentences, or it is how words of
// that type are used.
import type { Example, GrammarPoint, Word } from '../db/types'
import { posAbbrs } from './pos'
import { TELLING } from './sentenceGrammar'

export type RelationKind = 'direct' | 'example' | 'type'

export interface GrammarLink {
  id: string
  kind: RelationKind
  /** kind "example": the example sentence that uses the structure. */
  example?: Example
  /** kind "type": the word type, e.g. "tính từ". */
  type?: string
}

/** Words that are part of each built-in structure. */
const DIRECT: Record<string, string> = {
  'hsk1-shi': '是',
  'hsk1-you': '有 没有 有的 有些 有一些',
  'hsk1-ma': '吗',
  'hsk1-ne': '呢',
  'hsk1-shenme': '什么 谁 哪 哪儿 哪里 哪些 为什么',
  'hsk1-ji-duoshao': '几 多少',
  'hsk1-zenme': '怎么 怎么样 怎样 怎么办',
  'hsk1-bu-mei': '不 没 没有',
  'hsk1-hen-adj': '很 非常 十分 真 挺 比较',
  'hsk1-ye-dou': '也 都',
  'hsk1-zai': '在 住',
  'hsk1-de-poss': '的',
  'hsk1-measure': '个 两 这 那 几 些 一些',
  'hsk1-time-order': '时候 时间 有时候 每天',
  'hsk1-le-done': '了',
  'hsk1-le-change': '了',
  'hsk1-xiang-yao': '想 要',
  'hsk1-hui-neng': '会 能 可以 能够',
  'hsk1-tai-le': '太',
  'hsk1-ba': '吧',
  'hsk1-yixia': '一下儿',
  'hsk1-he': '和 跟',
  'hsk1-haishi': '还是 或者',
  'hsk1-zhengzai': '正在 正 在 呢',
  'hsk1-v-bu-v': '是不是 能不能',
  'hsk1-date-time': '年 月 日 号 星期 点 分 刻 半',
  'hsk2-guo': '过 曾经 从来',
  'hsk2-bi': '比 更 不如',
  'hsk2-meiyou-yiyang': '没有 一样 不如 相同',
  'hsk2-de-complement': '得',
  'hsk2-result-comp': '完 到 懂 见 看到 看见 听到 听见 找到 见到',
  'hsk2-direction-comp': '来 去 进 出 上 下 回 进来 进去 出来 出去 回来 回去 过来 过去 上来 上去 下来 下去 起来',
  'hsk2-zhe': '着',
  'hsk2-yao-le': '要 就要 快要 快',
  'hsk2-yijing': '已经 已 早就 早已',
  'hsk2-jiu-cai': '就 才',
  'hsk2-yinwei': '因为 所以 由于 因此',
  'hsk2-suiran': '虽然 但是 但 可是 不过 尽管',
  'hsk2-ruguo': '如果 的话 要是 假如 就',
  'hsk2-yibian': '一边',
  'hsk2-you-you': '又 既',
  'hsk2-xian-zai': '先 再 然后 首先',
  'hsk2-yuelaiyue': '越来越 越',
  'hsk2-youdianr': '有点儿 一点儿 有一点儿',
  'hsk2-shi-de': '是',
  'hsk2-ci-bian': '次 遍',
  'hsk2-duration': '小时 分钟 多久 一会儿 天 年',
  'hsk2-li': '离 远 近 距离',
  'hsk2-gei-dui-gen': '给 对 跟 向',
  'hsk2-bie': '别 不要 不用',
  'hsk2-zai-you': '再 又 再次',
  'hsk2-zui-geng': '最 更 更加 最好',
  'hsk2-chule': '除了 以外',
}

const direct = new Map<string, string[]>()
for (const [id, words] of Object.entries(DIRECT)) {
  for (const w of words.split(' ')) direct.set(w, [...(direct.get(w) ?? []), id])
}

/** Verbs of state: 了 and 过 rarely fit them. */
const STATE_VERBS = new Set('是 有 在 喜欢 爱 知道 觉得 认识 希望 认为 以为 相信 需要 属于 等于 像 叫 姓 怕 应该 可能 愿意 想 要 会 能 可以 能够 住'.split(' '))
/** Adjectives without degrees: no 很, 比 or 太. */
const NO_DEGREE = new Set('男 女 对 错 主要 共同 所有 一般 一样 真正 重点 基本 全部 唯一'.split(' '))
/** Nouns that have no word type in the source list. */
const UNTYPED_NOUNS = new Set('面条儿 男孩儿 女孩儿 小孩儿 短信 公交车 画儿 笑话儿 银行卡 红酒 翻译 高铁 名牌儿 模特儿 著作 二维码 胡同儿 华语 寿司 水产品 微博 小偷儿'.split(' '))
const CLOCK = /[点分刻钟月日号年周]|星期|小时/

/** Points that show how words of this type are used in a sentence. */
function byType(w: Pick<Word, 'hanzi' | 'pos'>): { ids: string[]; type: string } | null {
  if (!w.pos?.length && UNTYPED_NOUNS.has(w.hanzi)) return { type: 'danh từ', ids: ['hsk1-measure', 'hsk1-de-poss'] }
  const raw = w.pos?.[0]
  const abbr = posAbbrs(w.pos)[0]
  if (raw === 't') return { type: 'từ chỉ thời gian', ids: ['hsk1-time-order', ...(CLOCK.test(w.hanzi) ? ['hsk1-date-time'] : [])] }
  if (raw === 's' || raw === 'ns' || raw === 'f') return { type: 'từ chỉ nơi chốn', ids: ['hsk1-zai', 'hsk1-you'] }
  switch (abbr) {
    case 'tt': return raw === 'b' || NO_DEGREE.has(w.hanzi) ? { type: 'tính từ', ids: ['hsk1-de-poss'] } : { type: 'tính từ', ids: ['hsk1-hen-adj', 'hsk2-bi', 'hsk1-tai-le'] }
    case 'đgt': return { type: 'động từ', ids: STATE_VERBS.has(w.hanzi) ? ['hsk1-bu-mei', 'hsk1-v-bu-v'] : ['hsk1-le-done', 'hsk1-bu-mei', 'hsk2-guo'] }
    case 'dt': return { type: 'danh từ', ids: ['hsk1-measure', 'hsk1-de-poss'] }
    case 'lgt': return { type: 'lượng từ', ids: ['hsk1-measure', 'hsk1-ji-duoshao'] }
    case 'st': return { type: 'số từ', ids: ['hsk1-measure', 'hsk1-ji-duoshao'] }
    case 'đt': return { type: 'đại từ', ids: ['hsk1-de-poss'] }
    case 'pht': return { type: 'phó từ', ids: ['hsk1-ye-dou'] }
    case 'gt': return { type: 'giới từ', ids: ['hsk2-gei-dui-gen'] }
    default: return null
  }
}

/**
 * Grammar for a word, closest relation first. `own` are the user's own points:
 * they count when their title or structure contains the word.
 */
export function relatedGrammar(w: Pick<Word, 'hanzi' | 'pos' | 'examples'>, own: Pick<GrammarPoint, 'id' | 'title' | 'pattern'>[] = [], max = 4): GrammarLink[] {
  const out: GrammarLink[] = []
  const add = (l: GrammarLink) => { if (out.length < max && !out.some((o) => o.id === l.id)) out.push(l) }
  for (const g of own) if (`${g.title} ${g.pattern}`.includes(w.hanzi)) add({ id: g.id, kind: 'direct' })
  for (const id of direct.get(w.hanzi) ?? []) add({ id, kind: 'direct' })
  if (out.length < 3) {
    for (const [id, re] of TELLING) {
      const example = w.examples.find((e) => re.test(e.zh))
      if (example && out.filter((o) => o.kind === 'example').length < 2) add({ id, kind: 'example', example })
    }
  }
  const t = byType(w)
  if (t) for (const id of t.ids) if (out.length < 3) add({ id, kind: 'type', type: t.type })
  return out
}
