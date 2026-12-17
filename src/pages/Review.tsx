import PageHeader from '../components/PageHeader'
import ComingSoon from '../components/ComingSoon'

export default function Review() {
  return (
    <>
      <PageHeader title="Ôn tập" sub="Lặp lại ngắt quãng (FSRS)" />
      <ComingSoon phase={4} items={['Thẻ: chữ Hán + âm thanh + pinyin → nghĩa', 'Lật thẻ và tự đánh giá: Quên / Khó / Được / Dễ', 'Tuỳ chọn gõ đáp án', '10 từ mới, 100 lượt ôn mỗi ngày']} />
    </>
  )
}
