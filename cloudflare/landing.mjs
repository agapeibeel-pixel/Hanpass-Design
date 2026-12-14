// Keep public artwork separate from the authenticated studio and its API.
export const introAssets = new Set([
  '/assets/studio-mark.svg',
  '/vendor/seed/hanpass.css',
  '/vendor/seed/hanpass.js',
  '/vendor/seed/LICENSE.txt',
  '/vendor/seed/NOTICE.txt',
  '/hanpass.css',
  '/intro/intro.css',
  '/intro/intro.js',
  '/intro/motion.wasm',
  '/intro/hanpass.svg',
  '/intro/seoul.webp',
  '/intro/design.webp',
  '/intro/team.webp',
  '/assets/fonts/PretendardVariable.woff2',
]);

const icon = (paths) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
const arrow = icon('<path d="M4 12h16m-7-7 7 7-7 7"/>');
const chevron = icon('<path d="m9 5 7 7-7 7"/>');
const close = icon('<path d="m6 6 12 12M6 18 18 6"/>');

export const landing = `<!doctype html>
<html lang="ko" data-seed-color-mode="light-only">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>한패스 디자인 스튜디오 · Hanpass Design</title>
  <link rel="preload" href="/intro/seoul.webp" as="image" fetchpriority="high">
  <link rel="preload" href="/assets/fonts/PretendardVariable.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="icon" type="image/svg+xml" href="/assets/studio-mark.svg">
  <link rel="stylesheet" href="/vendor/seed/hanpass.css" />
    <link rel="stylesheet" href="/hanpass.css" />
    <link rel="stylesheet" href="/intro/intro.css">
  <script type="module" src="/intro/intro.js"></script>
</head>
<body>
  <header>
    <a class="brand" href="/" aria-label="Hanpass Design"><img src="/intro/hanpass.svg" alt="hanpass"><span>Design</span></a>
    <nav id="links">
      <a href="/studio" data-en="Templates">템플릿</a>
      <a href="/studio#mine" data-en="My projects">내 작업</a>
      <button id="guide" data-en="How to use" aria-haspopup="dialog">이용 가이드</button>
    </nav>
    <div class="account">
      <label class="language">
        ${icon('<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>')}
        <select id="language" aria-label="언어 / Language"><option value="ko">한국어</option><option value="en">English</option></select>
        ${chevron}
      </label>
      <a class="login" data-action="neutralWeak" data-en="Sign in" href="/studio">로그인</a>
      <button id="menu" aria-expanded="false" aria-controls="links" aria-label="메뉴" data-label="Menu">
        ${icon('<path d="M3 6h18M3 12h18M3 18h18"/>')}${close}
      </button>
    </div>
  </header>
  <main class="hero" aria-label="한패스 디자인 소개" data-label="About Hanpass Design">
    <svg class="masks" aria-hidden="true">
      <defs>
        <clipPath id="hieut" clipPathUnits="objectBoundingBox">
          <path d="M0 0H1V.23H.91A.5 .49 0 1 1 .09 .23H0Z"/>
        </clipPath>
      </defs>
    </svg>
    <div class="photos" aria-hidden="true">
      <div class="shot current"><img alt="" draggable="false" src="/intro/seoul.webp" fetchpriority="high"></div>
      <div class="shot"><img alt="" draggable="false" src="/intro/design.webp"></div>
      <div class="shot"><img alt="" draggable="false" src="/intro/team.webp"></div>
    </div>
    <div class="copy">
      <div id="captions" aria-live="off" aria-atomic="true">
        <section>
          <h1><span data-en="One design,">하나의 디자인,</span><span data-en="many languages.">전 세계의 언어로.</span></h1>
          <p data-en="Adapt Hanpass stories for your local audience.">한패스 카드뉴스를 각 나라의 언어로 손쉽게 편집하세요.</p>
        </section>
        <section hidden>
          <h1><span data-en="A new message,">문구를 바꿔도</span><span data-en="the same style.">한패스답게.</span></h1>
          <p data-en="Edit text and swap photos right on your team’s templates.">템플릿에서 문구와 사진을 바로 바꿔 보세요.</p>
        </section>
        <section hidden>
          <h1><span data-en="Made together,">함께 만든 카드,</span><span data-en="shared your way.">한 번에 내보내요.</span></h1>
          <p data-en="Download a single card or export the whole series in one go.">현재 카드 한 장이나 전체를 내려받을 수 있어요.</p>
        </section>
      </div>
      <a data-action="neutralWeak" data-size="large" class="start" href="/studio"><span data-en="Open studio">스튜디오 시작하기</span>${arrow}</a>
    </div>
    <div class="controls">
      <div class="counter">
        <span id="number">01</span>
        <div class="track"><i></i></div>
        <span class="total">03</span>
        <button id="play" aria-label="일시 정지" hidden>
          ${icon('<path d="M8 5v14M16 5v14" stroke-width="3.4"/>')}
          ${icon('<path d="m6 4 13 8-13 8Z" fill="currentColor"/>')}
        </button>
      </div>
      <div class="arrows">
        <button id="prev" aria-label="이전 장면" data-label="Previous slide">${chevron}</button>
        <button id="next" aria-label="다음 장면" data-label="Next slide">${chevron}</button>
      </div>
    </div>
  </main>
  <dialog aria-labelledby="guide-title">
    <form method="dialog"><button aria-label="닫기" data-label="Close">${close}</button></form>
    <h2 id="guide-title" data-en="Making a card series">카드뉴스 만들기</h2>
    <ol>
      <li><b data-en="Choose your template">템플릿 선택</b><p data-en="Sign in with your Hanpass account. Select a country and a template to open your own copy.">한패스 계정으로 로그인한 뒤 국가와 템플릿을 선택하세요. 내 작업에 복사본이 생겨요.</p></li>
      <li><b data-en="Edit text and photos">문구와 사진 편집</b><p data-en="Double-click text or tap Edit text. Select a photo to replace it. Locked elements stay in place.">문구를 더블클릭하거나 문구 편집을 누르세요. 사진을 누르면 교체할 수 있어요. 잠긴 요소는 유지돼요.</p></li>
      <li><b data-en="Export your cards">내보내기</b><p data-en="Changes save automatically. Export one or all cards as PNG or SVG.">수정한 내용은 자동 저장돼요. 내보내기에서 현재 카드나 전체 카드를 PNG 또는 SVG로 받으세요.</p></li>
    </ol>
    <a href="/studio" data-action="brandSolid" data-size="large" class="start"><span data-en="Open studio">스튜디오 시작하기</span>${arrow}</a>
  </dialog>
</body>
</html>`;
