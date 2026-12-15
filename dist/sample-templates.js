// Keep editable artwork behind Access. Only the landing page metadata and raster covers are public.
const examples = [
  {
    title: '첫 해외송금 가이드',
    english: 'Your first international transfer',
    pages: ['01-cover', '02-signup', '03-identity', '04-fees'].map((file, i) => ({
      name: ['표지', '앱 가입', '본인확인', '수수료 확인'][i],
      source: '/assets/cardnews/' + file + '.svg',
    })),
  },
  {
    title: '친구 초대 이벤트',
    english: 'Invite a friend',
    art: 'gift',
    bg: '#fff0ed',
    ink: '#ad2348',
    accent: '#ff6684',
    tag: 'EVENT',
    square: true,
    headline: ['친구와 함께라면', '기쁨도 두 배!'],
    details: [
      ['친구에게 공유하기', '초대 링크를 보내 주세요.'],
      ['이벤트 참여하기', '앱에서 참여 조건을 확인하세요.'],
    ],
  },
  {
    title: '여행 전 준비 체크리스트',
    english: 'Travel checklist',
    art: 'travel',
    bg: '#c8ecff',
    ink: '#123a83',
    accent: '#3889d5',
    tag: 'TRAVEL TIP',
    headline: ['해외여행 준비,', '이것만 챙겨요'],
    details: [
      ['여권 확인하기', '유효기간을 미리 확인하세요.'],
      ['결제 수단 준비', '해외 이용 설정을 확인하세요.'],
      ['연락처 저장', '필요한 연락처를 기록해 두세요.'],
    ],
  },
  {
    title: '한패스 월렛 사용법',
    english: 'Hanpass wallet guide',
    art: 'wallet',
    bg: '#083e39',
    ink: '#deff90',
    accent: '#abdd99',
    tag: 'HANPASS WALLET',
    headline: ['내 손안의 지갑', '한패스 월렛'],
    details: [
      ['잔액 확인하기', '앱에서 월렛을 열어 보세요.'],
      ['이용 내역 보기', '거래 날짜와 금액을 확인하세요.'],
    ],
  },
  {
    title: '보이스피싱 예방 수칙',
    english: 'Phone scam prevention',
    art: 'shield',
    bg: '#ffda66',
    ink: '#2b2635',
    accent: '#ee6b30',
    tag: 'SAFETY',
    square: true,
    headline: ['수상한 전화,', '잠깐 멈추세요'],
    details: [
      ['인증번호는 비밀', '다른 사람에게 알려주지 마세요.'],
      ['링크는 신중하게', '낯선 링크를 누르지 마세요.'],
    ],
  },
  {
    title: '해외송금 수수료 안내',
    english: 'Transfer fee guide',
    art: 'global',
    bg: '#18225c',
    ink: '#ffffff',
    accent: '#8ba3ff',
    tag: 'MONEY GUIDE',
    headline: ['해외송금할 때', '얼마가 들까요?'],
    details: [
      ['송금 국가 선택', '받는 국가와 통화를 골라 주세요.'],
      ['송금 금액 입력', '수수료와 적용 환율을 확인하세요.'],
    ],
  },
  {
    title: '한패스 카드 이용 가이드',
    english: 'Hanpass card guide',
    art: 'cards',
    bg: '#eedfff',
    ink: '#4d2696',
    accent: '#ac78e8',
    tag: 'CARD GUIDE',
    headline: ['한패스 카드', '처음이라면?'],
    details: [
      ['카드 등록', '앱에서 내 카드를 등록하세요.'],
      ['카드 관리', '이용 설정과 내역을 확인하세요.'],
    ],
  },
  {
    title: '송금 전 확인할 세 가지',
    english: 'Before you transfer',
    art: 'calendar',
    bg: '#d9f5eb',
    ink: '#0d514a',
    accent: '#68bd9f',
    tag: 'CHECKLIST',
    square: true,
    headline: ['보내기 전', '딱 세 가지만!'],
    details: [
      ['받는 사람', '영문 이름을 확인하세요.'],
      ['계좌 정보', '은행과 계좌번호를 확인하세요.'],
      ['최종 금액', '수수료와 받을 금액을 확인하세요.'],
    ],
  },
];
function artwork(example, index) {
  if (example.pages) return example.pages[index];
  const { art, bg, ink, accent, tag, headline, square, details } = example;
  const height = square ? 1080 : 1350;
  const [line1, line2] = index ? details[index - 1] : headline;
  const name = index ? line1 : '표지';
  const image =
    art === 'cards'
      ? 'hanpass-cards.png'
      : art === 'shield'
        ? 'fluent-3d/shield_3d.png'
        : 'campaign-3d/' + art + '.png';
  const center = ['gift', 'calendar', 'travel', 'shield'].includes(art);
  const x = center ? 540 : 78;
  const top = square ? 258 : 311;
  const side = square ? 606 : 815;
  const y = height - side - 27;
  const source =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 ' +
    height +
    '" font-family="Pretendard, sans-serif">' +
    '<rect width="1080" height="' +
    height +
    '" fill="' +
    bg +
    '"/>' +
    '<g stroke="' +
    accent +
    '" fill="none" opacity=".43" stroke-width="3" transform="translate(540 ' +
    (height - 255) +
    ') rotate(-15)"><ellipse rx="740" ry="276"/><ellipse rx="739" ry="305"/></g>' +
    '<g fill="' +
    accent +
    '"><path d="M860 488q3 50 48 54-45 3-48 53-3-50-48-53 45-4 48-54"/><circle cx="152" cy="' +
    (height - 310) +
    '" r="19"/></g>' +
    '<g fill="' +
    ink +
    '" text-anchor="' +
    (center ? 'middle' : 'start') +
    '">' +
    '<text data-name="제목" x="' +
    x +
    '" y="' +
    top +
    '" font-weight="850" font-size="113" letter-spacing="-6"><tspan x="' +
    x +
    '">' +
    line1 +
    '</tspan><tspan x="' +
    x +
    '" dy="127" font-size="' +
    (index ? 55 : 113) +
    '" letter-spacing="' +
    (index ? -2 : -6) +
    '">' +
    line2 +
    '</tspan></text>' +
    '<text data-name="분류" x="' +
    x +
    '" y="112" font-size="37" font-weight="740" letter-spacing="4">' +
    tag +
    (index ? '  /  0' + index : '') +
    '</text></g>' +
    '<image data-name="대표 이미지" x="' +
    (540 - side / 2) +
    '" y="' +
    y +
    '" width="' +
    side +
    '" height="' +
    side +
    '" href="IMAGE"/></svg>';
  return { name, image: '/assets/' + image, markup: source };
}
export function sampleCatalog() {
  return examples.map((example, i) => ({
    id: 'sample-' + i,
    title: example.title,
    english: example.english,
    pageCount: example.pages?.length ?? example.details.length + 1,
    width: 1080,
    height: example.square ? 1080 : 1350,
    cover: '/intro/covers/sample-' + i + '.jpg',
  }));
}

export function sampleTemplates() {
  return examples.map((example, i) => ({
    id: 'sample-' + i,
    sample: true,
    title: document.documentElement.lang === 'en' ? example.english : example.title,
    pages:
      example.pages ||
      Array.from({ length: example.details.length + 1 }, (_, index) => artwork(example, index)),
  }));
}
