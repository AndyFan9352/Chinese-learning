const sources = [
  { name: 'Danh sách từ HSK 3.0', by: 'complete-hsk-vocabulary (drkameleon), elkmovie/hsk30', license: 'MIT', url: 'https://github.com/drkameleon/complete-hsk-vocabulary' },
  { name: 'Nghĩa tiếng Việt', by: 'CVDICT (Phong Phan)', license: 'CC BY-SA 4.0', url: 'https://github.com/ph0ngp/CVDICT' },
  { name: 'Nghĩa tiếng Anh', by: 'CC-CEDICT (MDBG)', license: 'CC BY-SA 4.0', url: 'https://www.mdbg.net/chinese/dictionary?page=cc-cedict' },
  { name: 'Câu ví dụ', by: 'Tatoeba', license: 'CC BY 2.0 FR', url: 'https://tatoeba.org' },
  { name: 'Thứ tự nét', by: 'Hanzi Writer / Make Me a Hanzi', license: 'MIT; dữ liệu nét: Arphic Public License', url: 'https://hanziwriter.org' },
]

import Fold from './Fold'

export default function Credits() {
  return (
    <Fold icon="©" title="Nguồn dữ liệu" summary="HSK 3.0, CVDICT, CC-CEDICT, Tatoeba, Hanzi Writer">
      <div className="text-sm">
      <ul className="space-y-1.5">
        {sources.map((s) => (
          <li key={s.name}>
            <span className="font-medium">{s.name}:</span>{' '}
            <a href={s.url} target="_blank" rel="noreferrer" className="underline">{s.by}</a>{' '}
            <span className="text-stone-500 dark:text-slate-400">({s.license})</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-stone-500 dark:text-slate-400">
        Nghĩa tiếng Việt được dịch tự động từ CC-CEDICT nên có thể chưa chuẩn; bạn có thể sửa từng từ.
        Ngữ pháp, bài đọc, bản dịch tiếng Việt của câu ví dụ và một số nghĩa được viết riêng cho ứng dụng này. Pinyin câu ví dụ được tạo tự động.
      </p>
      </div>
    </Fold>
  )
}
