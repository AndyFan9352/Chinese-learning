import PageHeader from '../components/PageHeader'
import ComingSoon from '../components/ComingSoon'

export default function Grammar() {
  return (
    <>
      <PageHeader title="Ngữ pháp" sub="Điểm ngữ pháp theo cấp HSK" />
      <ComingSoon phase={5} items={['Cấu trúc, giải thích và ví dụ', 'Bài tập điền vào chỗ trống', 'Bài tập sắp xếp câu']} />
    </>
  )
}
