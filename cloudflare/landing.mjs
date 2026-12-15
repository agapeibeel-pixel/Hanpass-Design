import { icon as studioIcon } from '../dist/card-icons.js';

// Keep public artwork separate from the authenticated studio and its API.
export const introAssets = new Set([
  '/assets/studio-mark.svg',
  '/vendor/seed/hanpass.css',
  '/vendor/seed/hanpass.js',
  '/vendor/seed/LICENSE.txt',
  '/vendor/seed/NOTICE.txt',
  '/hanpass.css',
  '/intro/intro.css',
  '/gallery.css',
  '/intro/gallery.js',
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
  <link rel="stylesheet" href="/gallery.css">
  <link rel="stylesheet" href="/intro/intro.css">
  <script type="module" src="/intro/intro.js"></script>
</head>
<body>
  <header>
    <a class="brand" href="/"><img src="/intro/hanpass.svg" alt="hanpass" /></a>
    <nav id="links">
      <a href="#gallery" data-en="Templates">템플릿</a>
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
  <main>
  <section class="hero" aria-label="한패스 디자인 소개" data-label="About Hanpass Design">
    <!-- Solid Compact paths from hanpass logo symbol_v01.ai, in 340 pt local coordinates. -->
    <svg class="photos" viewBox="0 0 746 704" aria-hidden="true">
      <defs>
        <clipPath id="hieut">
          <path d="M340 0H0V78H27.027C9.927 104.519 0 136.1 0 170C0 263.888 76.112 340 170 340C263.888 340 340 263.888 340 170C340 136.1 330.073 104.519 312.973 78H340Z"/>
        </clipPath>
        <clipPath id="pieup">
          <path d="M340 0H0V78H25.943V262H0V340H340V262H314.058V78H340Z"/>
        </clipPath>
        <clipPath id="siot">
          <path d="M340 340H0L75.35 0H264.569Z"/>
        </clipPath>
      </defs>
      <g class="shot current" clip-path="url(#hieut)">
        <image href="/intro/seoul.webp" width="340" height="340" preserveAspectRatio="xMidYMid slice"/>
      </g>
      <g class="shot" transform="translate(112 364)" clip-path="url(#siot)">
        <image href="/intro/design.webp" width="340" height="340" preserveAspectRatio="xMidYMid slice"/>
      </g>
      <g class="shot" transform="translate(406 100)" clip-path="url(#pieup)">
        <image href="/intro/team.webp" width="340" height="340" preserveAspectRatio="xMidYMid slice"/>
      </g>
    </svg>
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
      <a data-action="neutralWeak" data-size="large" class="start" href="#gallery"><span data-en="Browse templates">템플릿 둘러보기</span>${arrow}</a>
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
  </section>
  <section id="gallery" aria-labelledby="catalog-title">
    <div class="catalog-head">
      <div>
        <div class="title-line">
          <h2 id="catalog-title" data-en="Card news templates">카드뉴스 템플릿</h2>
          <span id="result-count" data-badge="brand" aria-live="polite"></span>
        </div>
        <p id="catalog-caption" data-en="Preview a design, then sign in to edit your own copy.">원하는 디자인을 미리 보고, 로그인 후 내 언어로 편집하세요.</p>
      </div>
      <label class="search">${studioIcon('search')}<input type="search" id="query" aria-label="템플릿 검색" data-label="Search templates" placeholder="템플릿 검색"></label>
    </div>
    <div class="gallery-controls">
      <div id="filters" role="group" aria-label="카드 규격" data-label="Card format">
        <button data-filter="all" aria-pressed="true"><span data-en="All">전체</span></button>
        <button data-filter="square" aria-pressed="false"><i data-icon="square">${studioIcon('square')}</i><span data-en="Square 1:1">정사각형 1:1</span></button>
        <button data-filter="portrait" aria-pressed="false"><i data-icon="portrait">${studioIcon('portrait')}</i><span data-en="Portrait 4:5">세로형 4:5</span></button>
      </div>
      <select id="sort" aria-label="정렬" data-label="Sort">
        <option value="updated" data-en="Newest">최신순</option>
        <option value="title" data-en="Name">이름순</option>
      </select>
    </div>
    <div id="gallery-grid"></div>
    <div id="gallery-state" hidden>
      ${studioIcon('folder')}
      <span id="gallery-empty" role="status" data-en="No templates have been published yet.">아직 공개된 템플릿이 없습니다.</span>
      <span id="gallery-no-match" role="status" hidden data-en="No matching templates.">검색 조건에 맞는 템플릿이 없습니다.</span>
      <button id="reset" data-action="neutralWeak" data-size="small" data-en="Clear filters">검색 조건 초기화</button>
    </div>
    <p id="gallery-error" hidden data-en="Could not load templates. Please refresh the page.">템플릿을 불러오지 못했습니다. 새로고침해 주세요.</p>
    <template id="cover-card">
      <button class="template" aria-haspopup="dialog">
        <span class="cover">
          <img class="cover-art" alt="">
          <span class="cover-count">${studioIcon('stack')}<span></span></span>
          <span class="open-card">${studioIcon('search')}<span></span></span>
        </span>
        <span class="template-title"><b></b><small></small></span>
      </button>
    </template>
  </section>
  </main>
  <dialog id="preview" aria-labelledby="preview-title">
    <form method="dialog"><button aria-label="닫기" data-label="Close">${close}</button></form>
    <h2 id="preview-title"></h2>
    <p id="preview-meta"></p>
    <img id="preview-cover" alt="">
    <a id="edit-design" data-action="brandSolid" data-size="large"><span data-en="Edit template">편집하기</span>${arrow}</a>
    <p data-en="A Hanpass sign-in is required to edit.">편집하려면 한패스 계정으로 로그인해 주세요.</p>
  </dialog>
  <dialog aria-labelledby="guide-title">
    <form method="dialog"><button aria-label="닫기" data-label="Close">${close}</button></form>
    <h2 id="guide-title" data-en="Making a card series">카드뉴스 만들기</h2>
    <ol>
      <li><b data-en="Choose your template">템플릿 선택</b><p data-en="Preview a template and click Edit template. Sign in with your Hanpass account to open a copy.">관심 있는 표지를 누르고 편집하기를 선택하세요. 한패스 계정으로 로그인하면 해당 템플릿의 복사본이 열려요.</p></li>
      <li><b data-en="Edit text and photos">문구와 사진 편집</b><p data-en="Edit each line in place. Longer translations scale down to fit the original width. Select a photo to replace it.">원본의 각 줄에 맞춰 번역해 보세요. 긴 문구는 폭에 맞게 줄어듭니다. 사진은 선택해서 교체할 수 있어요.</p></li>
      <li><b data-en="Export your cards">내보내기</b><p data-en="Changes save automatically. Export one or all cards as PNG or SVG.">수정한 내용은 자동 저장돼요. 내보내기에서 현재 카드나 전체 카드를 PNG 또는 SVG로 받으세요.</p></li>
    </ol>
    <a href="/studio" data-action="brandSolid" data-size="large" class="start"><span data-en="Open studio">스튜디오 시작하기</span>${arrow}</a>
    <p data-en="Company admins can sign in with Hanpass Google to upload SVG, SVGZ or PDF-compatible AI files.">회사 관리자는 Hanpass Google로 로그인해 SVG, SVGZ 또는 PDF 호환 AI 파일을 등록할 수 있어요.</p>
    <a href="/admin" data-action="neutralOutline" data-size="large" data-en="Admin sign-in">관리자 로그인</a>
  </dialog>
</body>
</html>`;
