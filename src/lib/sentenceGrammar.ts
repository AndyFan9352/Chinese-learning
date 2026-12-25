// Finds the built-in grammar points used in a sentence. Only structures that a
// pattern can recognise reliably are listed. (No regex lookbehind: iPhones
// before iOS 16.4 cannot load it.)

type Pattern = [id: string, pattern: RegExp]

/** Structures that say something about the sentence, most telling first. */
export const TELLING: Pattern[] = [
  ['hsk2-suiran', /虽然/],
  ['hsk2-yinwei', /因为|所以/],
  ['hsk2-ruguo', /如果|要是|的话，/],
  ['hsk2-chule', /(^|[，。])除了.+(外|还|也|都)/],
  ['hsk2-yibian', /一边.+一边/],
  ['hsk2-yuelaiyue', /越来越/],
  ['hsk2-you-you', /又[^，。]+又/],
  ['hsk2-xian-zai', /先.+(再|然后)/],
  ['hsk2-yao-le', /(快要|就要|快(?![餐乐点些速多]))[^，。快]{1,6}了[。！]/],
  ['hsk2-yijing', /已经.*了/],
  ['hsk2-bi', /[^对相]比(?![较赛如例方])[^，。？！]{2,}/],
  ['hsk2-meiyou-yiyang', /[跟和与像].+一样|没有[我你他她][^，。]{0,3}(高|大|好|快|多)/],
  ['hsk2-de-complement', /[说写跑学吃做看睡来开唱玩儿起走长打考住过踢弹演展烧穿累高白]得(很|不|好|真|太|非常|更|这么|那么|比|越)/],
  ['hsk2-shi-de', /是(在|从|坐|跟|和|昨天|去年|上|什么时候|怎么)[^，。？]+的[。？]/],
  ['hsk2-guo', /[去看吃来听学见做到说想喝读用住]过(?![来去年节程])/],
  ['hsk2-zhe', /[看坐站拿穿等笑开戴带躺挂放听]着/],
  ['hsk2-li', /离[^开婚，。]+(远|近)/],
  ['hsk2-youdianr', /有(一)?点儿|一点儿/],
  ['hsk2-bie', /(^|[，。！？你您])别(?![人的墅具名])|(^|[^要])不要/],
  ['hsk2-zui-geng', /最(?![近后初])|更(?![新改换])/],
  ['hsk2-ci-bian', /[一两三四五几](次|遍)/],
  ['hsk1-haishi', /还是.+？/],
  ['hsk1-zhengzai', /正在|(^|[^现存实])在.+呢/],
  ['hsk1-tai-le', /太(?![阳太极])[^，。]{1,4}了/],
  ['hsk1-yixia', /一下/],
  ['hsk1-v-bu-v', /([是有去来能会要想好对行可])[不没]\1/],
  ['hsk1-ba', /吧[。？！]/],
  ['hsk1-zenme', /怎么/],
]

/** Everyday structures: noted in lessons only after the telling ones. */
const EVERYDAY: Pattern[] = [
  ['hsk2-result-comp', /[做吃写看喝买说学用洗卖准](完|懂|到|错)|找到|听(懂|见|到)|看见|收到|碰见|遇到|(做|买|准备|写|学)好了/],
  ['hsk2-direction-comp', /[进出上下回走跑拿带搬送寄][来去](?!年)|过来|起来/],
  ['hsk2-duration', /了[^，。]{0,3}[一两二三四五六七八九十半几]+(个小时|个半小时|年|天|分钟|个月|个星期)|多长时间|多久/],
  ['hsk2-gei-dui-gen', /(给|对|跟|向)[^，。！不面]{1,5}(打|说|做|买|发|介绍|写|很|一起|学习|聊|见面|商量|感兴趣)/],
  ['hsk2-jiu-cai', /[^刚人]才[^能]|(点|分钟|小时|从小)[^，。]{0,4}就/],
  ['hsk2-zai-you', /再(?!见)|又/],
  ['hsk1-v-bu-v', /([大小贵冷热远近快忙吵在喜])[不没]\1/],
  ['hsk1-yixia', /([看走试听说找问想尝])\1/],
  ['hsk1-ji-duoshao', /几.*？|多少/],
  ['hsk1-shenme', /什么(?!的)|谁|哪/],
  ['hsk1-hui-neng', /[我你他她们也不还都就天定]会(?![议员])|(^|[^可])能(?![力])|可以/],
  ['hsk1-xiang-yao', /[我你您他她们也还不都就]想(?![到起法])|[我你您他她们也还就]要(?![是求])/],
  ['hsk1-ne', /呢？/],
  ['hsk1-ma', /吗？/],
  ['hsk1-le-done', /[买吃喝看写去来做学拿睡打借给说忘坐等照送换点]了(?![。？！，吗])/],
  ['hsk1-le-change', /[大小冷热晚饿累岁病贵坏黑钱雨不]了[。！，]/],
  ['hsk1-time-order', /(今天|明天|昨天|早上|上午|中午|下午|晚上|周末|现在|点)[^，。]*[^现正]在[^，。]+/],
  ['hsk1-date-time', /[一二两三四五六七八九十]点(?!儿)|星期[一二三四五六日天]|月.*[号日]/],
  ['hsk1-measure', /[一两三四五六七八九十几这那](本|杯|张|件|口|条|只|瓶|碗|斤|家|辆|位|双|种|间|个)/],
  ['hsk1-ye-dou', /[^，。]也|都/],
  ['hsk1-he', /[^暖，。]和(?![平])/],
  ['hsk1-hen-adj', /很(?!多[^，。！？了])|真(?![的正])|非常/],
  ['hsk1-zai', /(^|[^正现存实])在/],
  ['hsk1-you', /(^|[^没])有(?![点名意时的一没趣]|可能)|有一(?!点|[次天些])/],
  ['hsk1-bu-mei', /不(?![客过如同管])|没(?!关)/],
  ['hsk1-de-poss', /[我你您他她们爸妈师友生家校]的[\u4e00-\u9fff]/],
  ['hsk1-shi', /(^|[我你他她们这那不都也天家师友，])是/],
]

/** Ids of the grammar points used in a sentence, most telling first. */
export function grammarIn(zh: string, max = 3): string[] {
  const ids: string[] = []
  for (const [id, re] of [...TELLING, ...EVERYDAY]) if (!ids.includes(id) && re.test(zh)) ids.push(id)
  return ids.slice(0, max)
}
