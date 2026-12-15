// The public gallery receives only flattened covers. Access protects /studio and resolves
// the template ID to the current editable document after the sign-in redirect.
export function initGallery() {
  const byId = (id) => document.getElementById(id);
  const query = byId('query'),
    sort = byId('sort'),
    preview = byId('preview');
  const filters = [...byId('filters').children];
  let published = null,
    english = false,
    filter = 'all';

  function render() {
    if (!published) return;
    const search = query.value.trim().toLocaleLowerCase();
    const visible = published.filter((entry) => {
      const ratio = entry.width / entry.height;
      const match = filter === 'all' || Math.abs(ratio - (filter === 'square' ? 1 : 0.8)) < 0.005;
      return match && entry.title.toLocaleLowerCase().includes(search);
    });
    if (sort.value === 'title')
      visible.sort((a, b) => a.title.localeCompare(b.title, document.documentElement.lang));
    byId('result-count').textContent = visible.length;
    byId('gallery-state').hidden = visible.length > 0;
    byId('gallery-empty').hidden = published.length > 0;
    byId('gallery-no-match').hidden = byId('reset').hidden = !published.length;
    byId('gallery-grid').replaceChildren(
      ...visible.map((entry, index) => {
        const card = byId('cover-card').content.firstElementChild.cloneNode(true);
        const count = english
          ? entry.pageCount + (entry.pageCount === 1 ? ' page' : ' pages')
          : entry.pageCount + '장';
        const ratio = entry.width / entry.height;
        const format =
          Math.abs(ratio - 1) < 0.005
            ? '1:1'
            : Math.abs(ratio - 0.8) < 0.005
              ? '4:5'
              : entry.width + ' × ' + entry.height;
        const img = card.querySelector('img');
        if (index >= 8) img.loading = 'lazy';
        img.src = entry.cover;
        img.style.width = Math.min(100, ratio * 110) + '%';
        img.style.aspectRatio = entry.width + ' / ' + entry.height;
        card.querySelector('b').textContent = entry.title;
        card.querySelector('small').textContent = format;
        card.querySelector('.cover-count span').textContent = count;
        card.querySelector('.open-card span').textContent = english ? 'Preview' : '미리보기';
        card.onclick = () => {
          byId('preview-title').textContent = entry.title;
          byId('preview-meta').textContent = count + ' · ' + entry.width + ' × ' + entry.height + ' px';
          byId('preview-cover').src = entry.cover;
          byId('edit-design').href = '/studio?template=' + encodeURIComponent(entry.id);
          preview.showModal();
        };
        return card;
      }),
    );
  }
  for (const button of filters)
    button.onclick = () => {
      filter = button.dataset.filter;
      for (const item of filters) item.setAttribute('aria-pressed', String(item === button));
      render();
    };
  query.oninput = sort.onchange = render;
  byId('reset').onclick = () => {
    query.value = '';
    filters[0].click();
    query.focus();
  };
  preview.onclick = (event) => {
    if (event.target !== preview) return;
    const rect = preview.getBoundingClientRect();
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      preview.close();
  };
  async function load() {
    try {
      const response = await fetch('/gallery.json', { redirect: 'error' });
      if (!response.ok) throw Error();
      const feed = await response.json();
      published = feed.local
        ? JSON.parse(localStorage.getItem('hanpass-cardnews-templates-v1') || '[]')
            .filter((entry) => entry.publicCover)
            .map((entry) => ({
              id: entry.id,
              title: entry.title,
              pageCount: entry.pageCount,
              ...entry.publicCover,
            }))
        : feed.templates;
      byId('gallery-error').hidden = true;
      render();
    } catch {
      published = null;
      byId('gallery-grid').replaceChildren();
      byId('result-count').textContent = '';
      byId('gallery-state').hidden = true;
      byId('gallery-error').hidden = false;
    }
  }
  load();
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) load();
  });
  return (en) => {
    english = en;
    query.placeholder = query.getAttribute('aria-label');
    render();
  };
}
