import { visibleItems } from './geometry.js';
import { serialize } from '../card-svg.js';
import { T } from '../card-language.js';

// A review cue, not a currency converter. Preserve repeated values and units.
const currency = '(?:USD|KRW|VND|MNT|EUR|JPY|CNY|₩|₫|₮|[$€¥]|원|달러|동|đồng|төгрөг)';
const number = '[+-]?\\d+(?:[.,\\u00a0]\\d+)*';
const amounts = new RegExp(
  currency + '\\s*' + number + '|' + number + '\\s*(?:%|퍼센트|' + currency + ')',
  'giu',
);
export function signature(lines) {
  const result = [];
  for (const { text, required } of lines) {
    const value = text.normalize('NFKC').replace(/\s+/g, ' ').trim();
    if (!value) continue;
    const add = (kind, s) => result.push([kind, s]);
    for (const match of value.matchAll(amounts)) add('금액·비율', match[0]);
    if (/환율|exchange rate|tỷ giá|ханш/i.test(value)) add('환율', value);
    if (/수수료|무료|유료|\bfees?\b|miễn phí|phí |шимтгэл/i.test(value)) add('수수료', value);
    if (
      required ||
      /※|필수 고지|유의\s*사항|준법|약관|고지사항|disclaimer|terms apply|lưu ý|анхаар/i.test(value)
    )
      add('필수 고지', value);
  }
  return result;
}
function content(el) {
  // Preserve line boundaries in the comparison without modifying blank elements.
  return Array.from(el.childNodes, (n) => n.textContent)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}
function values(svg) {
  return signature(
    visibleItems(svg)
      .filter((el) => el.localName === 'text')
      .map((el) => ({
        text: content(el),
        required: el.dataset.required === 'true',
      })),
  );
}
function baseline(svg) {
  try {
    const list = JSON.parse(decodeURIComponent(svg.dataset.audit));
    if (
      Array.isArray(list) &&
      list.every(
        (pair) => Array.isArray(pair) && pair.length === 2 && pair.every((v) => typeof v === 'string'),
      )
    )
      return list;
  } catch {}
}
export function seedAudit(svg, reset = false) {
  if (!reset && svg.dataset.audit && baseline(svg)) return;
  svg.dataset.audit = encodeURIComponent(JSON.stringify(values(svg))).replaceAll('(', '%28');
}
export function trackNotice(svg, el) {
  const text = content(el);
  if (!text || el.dataset.required) return false;
  const records = baseline(svg) ?? values(svg);
  if (!signature([{ text }]).some(([key]) => key === '필수 고지'))
    records.push(['필수 고지', text.normalize('NFKC')]);
  el.dataset.required = 'true';
  svg.dataset.audit = encodeURIComponent(JSON.stringify(records)).replaceAll('(', '%28');
  return true;
}
export function differences(before, after) {
  const changes = [];
  for (const key of new Set([...before, ...after].map(([k]) => k))) {
    const collect = (rows) =>
      rows
        .filter(([k]) => key === k)
        .map(([, s]) => s)
        .sort();
    const a = collect(before),
      b = collect(after);
    if (JSON.stringify(a) !== JSON.stringify(b))
      changes.push({ key, before: a.join(' · '), after: b.join(' · ') });
  }
  return changes;
}
export function review(pages) {
  return pages.flatMap(({ svg }, index) => {
    if (!svg?.dataset.audit) return [];
    const before = baseline(svg);
    return before ? differences(before, values(svg)).map((item) => ({ ...item, index })) : [];
  });
}
export function publicSVG(svg, keepRequired = false) {
  const copy = svg.cloneNode(true);
  for (const el of [copy, ...copy.querySelectorAll('[data-audit],[data-required]')]) {
    el.removeAttribute('data-audit');
    if (!keepRequired) el.removeAttribute('data-required');
  }
  return serialize(copy);
}
export function showAudit(ctx, host) {
  const badge = document.getElementById('audit-count');
  const list = host.querySelector('.audit-list');
  const issues = review(ctx.doc.pages);
  badge.hidden = !issues.length;
  badge.textContent = T('검토') + ' ' + issues.length;
  if (!list) return;
  list.replaceChildren();
  if (!issues.length) list.textContent = T('비교 기준과 달라진 항목이 없습니다.');
  for (const item of issues) {
    const el = document.createElement('button');
    el.className = 'check-item';
    el.textContent = String(item.index + 1).padStart(2, '0') + ' · ' + T(item.key);
    const diff = document.createElement('span');
    diff.textContent = (item.before || '—') + ' → ' + (item.after || '—');
    el.append(diff);
    el.onclick = () => {
      if (!ctx.busy) ctx.selectPage(item.index);
    };
    list.append(el);
  }
}
