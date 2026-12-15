// Translate application chrome only. Artboard content and user-provided names
// never pass through this dictionary.
const english = {
  '디자인 삭제': 'Delete design',
  '디자인을 삭제할까요?': 'Delete this design?',
  '취소': 'Cancel',
  '삭제': 'Delete',
  '초안의 모든 카드가 삭제됩니다. 삭제 후에는 되돌릴 수 없습니다.': 'All cards in this draft will be deleted. This cannot be undone.',
  '원본과 홈 표지, 직원용 템플릿이 삭제됩니다. 직원이 저장한 작업은 유지됩니다. 삭제 후에는 되돌릴 수 없습니다.':
    'The original, home preview and staff template will be deleted. Staff copies will be kept. This cannot be undone.',
  '원본과 직원용 템플릿이 삭제됩니다. 직원이 저장한 작업은 유지됩니다. 삭제 후에는 되돌릴 수 없습니다.':
    'The original and staff template will be deleted. Staff copies will be kept. This cannot be undone.',
  '디자인이 변경되었거나 삭제되었습니다. 새로고침해 주세요.': 'This design has changed or was deleted. Please reload.',
  '저장을 완료한 후 삭제해 주세요.': 'Finish saving before deleting.',
  '디자인을 삭제했습니다.': 'Design deleted.',
  'Figma에서 SVG 내보내기': 'Export SVG from Figma',
  '사진과 문구를 담은 프레임을 선택하세요. SVG 옵션에서 텍스트 윤곽선을 끄고 ID 속성을 포함하세요.': 'Select the frame with photos and text. Turn off Outline text and enable Include ID attribute in SVG options.',
  '홈 표지에 문구를 반영했습니다.': 'Home preview updated.',
  '홈 표지 갱신에 실패했습니다. 새로고침해 주세요.': 'Failed to refresh the cover. Reload to retry.',
  '연결 이미지 추가': 'Add linked images',
  '이미지 선택': 'Choose images',
  '초안 열기': 'Open draft',
  '연결된 PNG, JPG, WebP도 함께 선택하세요.': 'Include linked PNG, JPG or WebP files.',
  'SVG에 사진 대신 파일 이름만 들어 있습니다. 같은 폴더에서 아래 이미지를 선택하거나 Illustrator에서 이미지를 포함해 다시 내보내세요.':
    'The SVG references separate files. Select the images listed below or export again with images embedded in Illustrator.',
  '이미지를 모두 연결할 때까지 초안 편집만 가능합니다.': 'You can edit a draft until all images are linked.',
  '목록에 있는 파일과 이름이 일치하지 않습니다.': 'Choose images with the exact names listed.',
  '같은 이름의 이미지가 여러 개입니다.': 'Multiple images have the same name.',
  'SVG 또는 PDF 호환 AI 파일을 선택해 주세요.': 'Select an SVG or a PDF-compatible AI file.',
  '홈에 제목과 표지 공개': 'Display the title and cover on the home page',
  '선택하면 로그인 전에도 제목과 첫 장을 볼 수 있습니다. 선택을 해제하고 다시 공유하면 홈에서 사라집니다.': 'Anyone can see the title and first page. Uncheck and republish to remove the preview.',
  '미리보기 표지가 올바르지 않습니다.': 'Invalid cover preview.',
  '디자인 원본을 등록하고 국가별 담당자에게 공유하세요.': 'Upload original designs and share them with local teams.',
  '저장한 카드뉴스를 이어서 편집하세요.': 'Continue editing your saved projects.',
  '국가를 선택하고 템플릿에서 문구와 사진을 바꿔 보세요.': 'Choose your country, then edit the text and photos in a template.',
  '검색 조건 초기화': 'Clear filters',
  '템플릿 둘러보기': 'Browse templates',
  편집하기: 'Edit',
  '끌어서 회전 · 클릭하면 15° 회전': 'Drag to rotate · Click to rotate 15°',
  '문구는 더블클릭, 사진은 클릭하세요. 끌어서 위치를 바꿀 수 있어요.':
    'Double-click text to edit, click a photo to replace it, or drag to move.',
  잠금: 'Lock',
  '잠금 해제': 'Unlock',
  '관리자가 문구를 잠갔습니다.': 'The administrator locked the text on this card.',
  '카드에서 문구 편집': 'Edit text on the card',
  '글꼴과 서식': 'Font and style',
  글꼴: 'Font',
  고딕: 'Sans serif',
  명조: 'Serif',
  고정폭: 'Monospace',
  굵게: 'Bold',
  기울임: 'Italic',
  밑줄: 'Underline',
  '왼쪽 정렬': 'Align left',
  '가운데 정렬': 'Center',
  '오른쪽 정렬': 'Align right',
  자간: 'Tracking',
  행간: 'Line height',
  '자동 줄바꿈': 'Wrap lines',
  혼합: 'Mixed',
  '이전 문구': 'Previous text',
  '다음 문구': 'Next text',
  'Enter로 적용': 'Enter to apply',
  'Enter로 적용 · Shift+Enter로 줄바꿈': 'Enter to apply · Shift+Enter for a new line',
  카드뉴스: 'Card news',
  카드: 'Card',
  템플릿: 'Templates',
  '국가 선택': 'Select country',
  '전체 국가': 'All countries',
  '작업 국가': 'Country',
  '편집 중': 'Editing',
  '이름으로 검색': 'Search by name',
  '템플릿 검색': 'Search templates',
  '내 작업 검색': 'Search projects',
  '템플릿 관리': 'Manage templates',
  '담당자 화면': 'Staff view',
  '카드뉴스 템플릿': 'Card news templates',
  '크기와 색상': 'Size and color',
  '카드 규격': 'Card format',
  정렬: 'Sort',
  표지: 'Cover',
  전체: 'All',
  '정사각형 1:1': 'Square 1:1',
  '세로형 4:5': 'Portrait 4:5',
  최신순: 'Newest',
  이름순: 'Name',
  '공유 중': 'Published',
  초안: 'Draft',
  '등록한 원본이 없습니다.': 'No drafts yet.',
  'SVG 파일을 여기에 놓거나 선택하세요': 'Drop SVG files here or choose files',
  '여러 장을 한 번에 등록할 수 있어요. PDF 호환 AI 파일도 지원합니다.':
    'Add multiple files at once. PDF-compatible AI files are also supported.',
  '파일 선택': 'Choose files',
  '미리보기를 불러오지 못했습니다.': 'Preview unavailable',
  '템플릿을 다시 불러와 주세요.': 'Reload the template.',
  '검색 조건에 맞는 카드뉴스가 없습니다.': 'No matching projects.',
  '이미지를 읽지 못했습니다.': 'Image unavailable.',

  '카드뉴스 스튜디오': 'Card News Studio',
  '디자인 워크스페이스': 'Design workspace',
  '작업 가이드': 'Guide',
  '한패스 디자인 시스템 보기': 'View Hanpass design system',
  '내 카드뉴스': 'My projects',
  '공유 템플릿': 'Shared templates',
  'Illustrator 아트보드를 불러와 문구와 이미지를 편집하세요.':
    'Import Illustrator artboards to edit their text and images.',
  '공유 템플릿을 열어 내 언어로 편집하세요.': 'Open a shared template and edit a copy in your language.',
  '템플릿 공유': 'Publish template',
  '디자인 가져오기': 'Import design',
  내보내기: 'Export',
  아트보드: 'Artboards',
  '아트보드 추가': 'Add artboards',
  'Illustrator 파일 준비': 'Prepare Illustrator files',
  'AI · SVG 내보내기 가이드': 'AI and SVG export guide',
  '카드뉴스 미리보기': 'Card news preview',
  '되돌리기': 'Undo',
  '되돌리기 (Ctrl/⌘ + Z)': 'Undo (Ctrl/⌘ + Z)',
  '다시 실행 (Ctrl/⌘ + Shift + Z)': 'Redo (Ctrl/⌘ + Shift + Z)',
  '다시 실행': 'Redo',
  축소: 'Zoom out',
  확대: 'Zoom in',
  '화면에 맞추기': 'Fit to canvas',
  '카드뉴스 이름 변경': 'Project settings',
  '이전 아트보드': 'Previous artboard',
  '다음 아트보드': 'Next artboard',
  '속성 편집': 'Properties',
  '레이어 종류': 'Layer types',
  텍스트: 'Text',
  이미지: 'Images',
  '텍스트 레이어': 'Text layers',
  '이미지 레이어': 'Image layers',
  닫기: 'Close',
  관리자: 'Admin',
  '최고 관리자': 'Owner',
  '고정 관리자': 'Configured admin',
  '관리자 관리': 'Manage admins',
  '회사 이메일': 'Work email',
  '추가': 'Add',
  '권한 해제': 'Remove',
  '관리자는 디자인을 등록하고 템플릿을 공유할 수 있습니다. 관리자 추가와 해제는 최고 관리자만 할 수 있습니다.':
    'Admins can upload designs and share templates. Only the owner can add or remove admins.',
  '추가한 관리자에게 /admin 주소를 알려 주세요. 초대 메일은 발송되지 않습니다.':
    'Share the /admin link with new admins. No invitation is sent.',
  '현재 계정에는 관리자 권한이 없습니다.': 'This account does not have admin access.',
  '관리자 계정이 따로 있다면 로그아웃한 뒤 관리자 전용 주소에서 다시 로그인해 주세요.':
    'To switch accounts, sign out and sign in again at the dedicated admin URL.',
  '로그아웃': 'Sign out',
  '관리자 로그인': 'Admin sign-in',
  '관리자로 추가할까요?': 'Grant admin access?',
  '관리자 권한을 해제할까요?': 'Remove admin access?',
  '관리자를 추가했습니다.': 'Admin added.',
  '관리자 권한을 해제했습니다.': 'Admin access removed.',
  '회사 이메일 주소를 확인해 주세요.': 'Check the company email address.',
  '고정된 관리자 계정입니다.': 'This account has a fixed admin role.',
  '이미 등록된 관리자입니다.': 'This account is already an admin.',
  '이미 해제된 관리자입니다.': 'This account is no longer an admin.',
  '최고 관리자만 변경할 수 있습니다.': 'Only the owner can manage admins.',
  직원: 'Staff',
  '불러오는 중': 'Loading',
  '다시 시도': 'Retry',
  '모든 카드를 불러오면 전체를 내보낼 수 있습니다.': 'You can export all cards once they finish loading.',
  '카드 불러오기 실패 · 다시 시도': 'Card failed to load · retry',
  '불러오지 못한 카드가 있습니다. 다시 시도해 주세요.': 'Some cards could not load. Please try again.',
  '이 브라우저에 저장됨': 'Saved in this browser',
  '저장 대기': 'Pending changes',
  '저장 중': 'Saving',
  '클라우드에 저장 중…': 'Saving to cloud…',
  '클라우드에 저장됨': 'Saved to cloud',
  '클라우드 저장 대기 · 이 브라우저에 보관 중': 'Waiting to sync · saved locally',
  '저장 충돌 · 복사본 저장': 'Save a copy to resolve conflict',
  '다른 창에서 수정됨 · 복사본 저장': 'Edited elsewhere · save a copy',
  '저장 실패 · 다시 시도': 'Save failed · retry',
  '불러오기 실패': 'Could not load',
  '편집 가능한 문구가 없습니다. Figma에서는 SVG 옵션의 ‘텍스트 윤곽선’을 끄고, Illustrator에서는 문자를 텍스트로 유지해 다시 내보내세요.':
    'No editable text. Turn off “Outline text” in Figma’s SVG options or keep live text in Illustrator, then export again.',
  '이 아트보드에는 교체할 이미지가 없습니다.': 'This artboard has no replaceable images.',
  '빈 문구': 'Empty text',
  '문구 편집': 'Edit text',
  내용: 'Content',
  문구: 'Text',
  '글자 크기': 'Font size',
  '글자 색상': 'Text color',
  혼합: 'Mixed',
  '이미지 교체': 'Replace image',
  '사진 선택': 'Choose image',
  'JPG, PNG, WebP · 원래 이미지 영역에 맞춰 교체합니다.':
    'JPG, PNG, or WebP. Keeps the existing image frame.',
  '작업 설정': 'Project settings',
  '카드뉴스 이름': 'Project name',
  '현재 아트보드 이름': 'Artboard name',
  '아트보드 순서': 'Artboard position',
  적용: 'Apply',
  'SVG, SVGZ 또는 PDF 호환 Illustrator 파일을 선택하세요. 파일명의 숫자 순서대로 추가합니다.':
    'Select SVG, SVGZ or PDF-compatible Illustrator files. Files are sorted by name and number.',
  '예: 첫 해외송금 가이드': 'e.g. First transfer guide',
  '파일 선택 또는 여기에 놓기': 'Choose files or drop them here',
  가져오기: 'Import',
  '아트보드 한 장이 카드 한 장입니다.': 'One artboard becomes one card.',
  '표지부터 순서대로 아트보드를 준비하세요.': 'Arrange the cover and subsequent artboards in order.',
  'SVG는 문자를 텍스트로 유지하세요.': 'Keep text live when exporting SVG.',
  '내보내기에서 아트보드 사용, 이미지 포함, 프레젠테이션 속성을 선택하세요. 윤곽선 처리된 글자는 도형으로 유지됩니다.':
    'Use Artboards, embed images, and choose Presentation Attributes. Outlined type remains a shape.',
  'AI는 PDF 호환 파일로 저장하세요.': 'Save AI files with PDF compatibility.',
  '여러 아트보드를 함께 가져옵니다. 문자 외의 그림은 배경으로 합쳐지므로 사진 교체가 필요할 때는 SVG를 사용하세요.':
    'All artboards are imported. Non-text artwork becomes a single background. Use SVG for replaceable photos.',
  '관리자가 공유하면 직원은 복사본을 편집합니다.': 'Publish a template for staff to copy.',
  '담당자 화면에서 국가와 템플릿을 선택하고 문구를 수정한 뒤 PNG로 내보내세요.':
    'In Staff view, choose a country and a template. Edit its text and export to PNG.',
  '카드뉴스 내보내기': 'Export project',
  '파일 형식': 'File format',
  'PNG 이미지': 'PNG image',
  'PNG 해상도': 'PNG resolution',
  '원본 크기 (1×)': 'Original (1×)',
  '고해상도 (2×)': 'High resolution (2×)',
  '카드별 크기 적용': 'Per artboard',
  '화면 확대 비율과 관계없이 무손실 PNG로 저장합니다.': 'Saves a lossless PNG at the selected size, independent of editor zoom.',
  '원본 크기와 벡터, 포함된 이미지를 유지합니다.': 'Keeps original dimensions, vectors and embedded images.',
  'PNG는 한 변 8,192px, 총 2,400만 픽셀까지 지원합니다. 더 큰 원본은 SVG로 저장하세요.':
    'PNG supports up to 8,192 px per side and 24 megapixels. Use SVG for larger originals.',
  'PNG 크기 제한을 초과했습니다. 낮은 배율이나 SVG를 선택해 주세요.': 'PNG size limit exceeded. Use a smaller scale or SVG.',
  '편집 가능한 SVG': 'Editable SVG',
  '아트보드 범위': 'Artboard range',
  '전체 아트보드': 'All artboards',
  '현재 아트보드': 'Current artboard',
  '여러 장을 선택하면 순서대로 ZIP 파일에 담습니다.':
    'Multiple artboards are numbered and downloaded together as a ZIP.',
  다운로드: 'Download',
  '템플릿 공유 설정': 'Sharing settings',
  '홈 공개': 'Public cover',
  '직원 공유': 'Staff only',
  '현재 아트보드를 공유 템플릿으로 등록합니다. 각국 직원은 자신의 복사본에서 문구와 이미지를 편집할 수 있습니다.':
    'Publish these artboards as a shared template. Staff can edit text and images in their own copies.',
  '편집 권한 · 로그인한 한패스 직원': 'Editing is limited to signed-in Hanpass staff.',
  '로컬 미리보기 · 이 브라우저에서 공유 흐름을 확인할 수 있습니다.':
    'Local preview · templates are shared within this browser.',
  '공유 템플릿에 등록했습니다.': 'Template published.',
  '언어별 복사본 만들기': 'Create a language edition',
  '원하는 국가명이나 언어를 작업 이름에 넣어 구분하세요.':
    'Include a country or language in the project name.',
  '작업 이름': 'Project name',
  '편집 시작': 'Start editing',
  '카드뉴스 보관함': 'Project library',
  '카드뉴스 기획': 'Card planner',
  '내 작업': 'My projects',
  '등록된 공유 템플릿이 없습니다.': 'No templates have been published yet.',
  '저장한 카드뉴스가 없습니다.': 'No saved projects yet.',
  '작업을 불러오지 못했습니다.': 'Could not load the workspace',
  '다시 불러오기': 'Reload',
  '가져올 파일을 선택해 주세요.': 'Choose a file to import.',
  '작업 이름을 입력해 주세요.': 'Enter a project name.',
  '이름을 입력해 주세요.': 'Enter a name.',
  '문구가 아트보드 밖으로 나갑니다.': 'This text extends beyond the artboard.',
  '폭에 맞추기': 'Fit text to artboard',
  '한 카드뉴스에는 최대 100장의 아트보드를 넣을 수 있습니다.': 'A project can contain up to 100 artboards.',
};
export function language() {
  return document.documentElement.lang;
}
export function T(value) {
  if (language() !== 'en' || typeof value !== 'string') return value;
  if (Object.hasOwn(english, value)) return english[value];
  if (/^\d+장의 아트보드를 가져왔습니다\.$/.test(value)) {
    const n = parseInt(value, 10);
    return n === 1 ? 'Imported 1 artboard.' : 'Imported ' + n + ' artboards.';
  }
  if (/^문구 \d+$/.test(value)) return value.replace('문구', 'Text');
  return value;
}
export function chromeLabels(root) {
  const labels = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    const original = node.data,
      key = original.trim(),
      target = node;
    if (Object.hasOwn(english, key))
      labels.push(() => {
        target.data = original.replace(key, T(key));
      });
  }
  for (const el of root.querySelectorAll('[aria-label],[title],[placeholder]')) {
    for (const attr of ['aria-label', 'title', 'placeholder']) {
      const key = el.getAttribute(attr);
      if (key && Object.hasOwn(english, key)) labels.push(() => el.setAttribute(attr, T(key)));
    }
  }
  return () => labels.forEach((apply) => apply());
}
