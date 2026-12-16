export const briefPhrases = [
  ['한패스 이용 안내', 'Hanpass guide', 'Hướng dẫn Hanpass', 'Hanpass гарын авлага'],
  ['이용 전', 'Before you start', 'Trước khi bắt đầu', 'Эхлэхийн өмнө'],
  ['꼭 확인하세요', 'Check the details', 'Hãy kiểm tra', 'Шалгаарай'],
  [
    '대상과 적용 조건을 확인하세요',
    'Review the terms and eligibility',
    'Xem điều kiện áp dụng',
    'Нөхцөл, шаардлагыг шалгаарай',
  ],
  ['한패스 앱에서', 'Open Hanpass', 'Mở Hanpass', 'Hanpass апп дээр'],
  ['자세히 알아보세요', 'Learn more', 'Tìm hiểu thêm', 'Дэлгэрэнгүй үзэх'],
  [
    '신청 전 최신 안내를 확인하세요',
    'Check the latest terms in the app',
    'Xem thông tin mới nhất trên ứng dụng',
    'Хамгийн сүүлийн мэдээллийг шалгаарай',
  ],
];
const phrases = [
  ...briefPhrases,
  ['송금 수수료', 'Transfer fee', 'Phí chuyển tiền', 'Шилжүүлгийн шимтгэл'],
  ['받는 금액', 'Amount received', 'Số tiền nhận được', 'Хүлээн авах дүн'],
  ['보내는 금액', 'Amount sent', 'Số tiền gửi', 'Илгээх дүн'],
  ['적용 환율', 'Exchange rate', 'Tỷ giá áp dụng', 'Валютын ханш'],
  ['이벤트 기간', 'Event period', 'Thời gian diễn ra sự kiện', 'Урамшууллын хугацаа'],
  ['참여 방법', 'How to participate', 'Cách tham gia', 'Хэрхэн оролцох вэ'],
  ['유의 사항', 'Important information', 'Lưu ý', 'Анхаарах зүйлс'],
  ['지금 확인하세요', 'Check now', 'Xem ngay', 'Одоо шалгаарай'],
  ['한국에서 베트남으로', 'From Korea to Vietnam', 'Từ Hàn Quốc đến Việt Nam', 'Солонгосоос Вьетнам руу'],
  ['마음을 보내요', 'Send your love', 'Gửi trọn yêu thương', 'Сэтгэлээ илгээе'],
  [
    '한패스 해외송금 가이드',
    'Hanpass transfer guide',
    'Hướng dẫn chuyển tiền quốc tế với Hanpass',
    'Hanpass олон улсын шилжүүлгийн заавар',
  ],
  ['가까워지는 거리,', 'Bridging distances,', 'Rút ngắn khoảng cách,', 'Зай ойртож,'],
  ['이어지는 마음', 'Connecting hearts', 'Kết nối yêu thương', 'Сэтгэл холбогдоно'],
  [
    '해외송금 시작하기',
    'Start an international transfer',
    'Bắt đầu chuyển tiền quốc tế',
    'Олон улсын шилжүүлэг хийх',
  ],
  ['언제 어디서나', 'Anytime, anywhere', 'Mọi lúc, mọi nơi', 'Хэзээ ч, хаана ч'],
  ['함께하는 한패스', 'Hanpass by your side', 'Luôn có Hanpass bên bạn', 'Hanpass үргэлж тантай хамт'],
  ['일상 속 금융 이야기', 'Everyday finance', 'Tài chính hằng ngày', 'Өдөр тутмын санхүү'],
  ['당신의 일상에', 'Everyday life,', 'Cuộc sống mỗi ngày,', 'Таны өдөр тутмын амьдралд'],
  ['한 걸음 더 가까이', 'One step closer', 'Gần bạn hơn một bước', 'Нэг алхам ойрхон'],
  ['한패스 이야기', 'The Hanpass story', 'Câu chuyện Hanpass', 'Hanpass-ийн түүх'],
  ['한국 생활의 시작', 'Starting life in Korea', 'Bắt đầu cuộc sống ở Hàn Quốc', 'Солонгост амьдрах эхлэл'],
  ['무엇이 필요할까요?', 'What do you need?', 'Bạn cần những gì?', 'Танд юу хэрэгтэй вэ?'],
  ['처음 만나는 한패스', 'Meet Hanpass', 'Làm quen với Hanpass', 'Hanpass-тай танилцъя'],
  ['한국에서', 'From Korea', 'Từ Hàn Quốc đến', 'Солонгосоос'],
  ['베트남으로', 'To Vietnam', 'Việt Nam', 'Вьетнам руу'],
];
const locales = ['ko', 'en', 'vi', 'mn'];
export function glossary(value, from, to) {
  const source = locales.indexOf(from);
  if (source < 0 || !value.trim()) return;
  return phrases.find((p) => p[source] === value.trim())?.[locales.indexOf(to)];
}
