import PageHeader from '../components/PageHeader'
import ComingSoon from '../components/ComingSoon'

export default function Vocab() {
  return (
    <>
      <PageHeader title="Từ vựng" sub="HSK 1–2 (HSK 3.0)" />
      <input
        disabled
        placeholder="Tìm chữ Hán, pinyin hoặc nghĩa…"
        className="card mb-3 w-full px-4 py-3 text-base outline-none placeholder:text-stone-400"
      />
      <ComingSoon phase={3} items={['Danh sách từ theo cấp HSK và thẻ (tag)', 'Trang tìm kiếm', 'Hoạt hình thứ tự nét, phát âm, màu thanh điệu', 'Mức độ ghi nhớ (giai đoạn + %)']} />
    </>
  )
}
