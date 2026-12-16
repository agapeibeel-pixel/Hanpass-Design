import { T } from '../card-language.js';
import { glossary } from './checks.js';
import { editableLines, applyTranslations } from './reflow.js';
import { seedAudit, review } from './audit.js';
import { serialize } from '../card-svg.js';

const targets = [
  ['VN', 'vi', 'Tiếng Việt'],
  ['MN', 'mn', 'Монгол'],
  ['US', 'en', 'English'],
  ['KR', 'ko', '한국어'],
];

function translated(page, translations) {
  const svg = page.svg.cloneNode(true);
  seedAudit(svg);
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:-20000px;top:0;visibility:hidden;pointer-events:none';
  box.attachShadow({ mode: 'open' }).append(svg);
  document.body.append(box);
  try {
    const edits = editableLines(svg)
      .map(({ run, original }) => ({ run, value: translations.get(original) }))
      .filter((e) => e.value);
    applyTranslations(svg, edits);
    return { name: page.name, svg };
  } finally {
    box.remove();
  }
}

export function editions(ctx, { html, button }) {
  const { modal, action, marketName, doc } = ctx;
  const body = modal(
    '국가별 시안 만들기',
    '<p class="dialog-note">카드 전체를 국가별로 복사합니다. 빈칸과 잠긴 문구는 원문을 유지합니다. 금액과 환율은 자동 환산하지 않습니다.</p><div class="edition-choices"></div><div class="edition-lines"></div><p class="error" role="alert"></p><div class="dialog-actions"></div>',
  );
  const choices = body.querySelector('.edition-choices'),
    list = body.querySelector('.edition-lines');
  const originals = [
    ...new Set(
      doc.pages
        .flatMap((p) => editableLines(p.svg).map((r) => r.original))
        .filter((s) => s.trim() && !/^\d+$/.test(s.trim())),
    ),
  ];
  const language = html('select', 'studio-select');
  language.setAttribute('aria-label', T('원문 언어'));
  for (const [, code, name] of targets) language.add(new Option(name, code));
  const sample = originals.join(' ');
  language.value = /[가-힣]/.test(sample)
    ? 'ko'
    : /[а-яөү]/i.test(sample)
      ? 'mn'
      : /[ăâđêôơưẠ-ỹ]/i.test(sample)
        ? 'vi'
        : 'en';
  const label = html('label', null, '원문 언어');
  label.append(language);
  choices.append(label);
  const markets = [];
  const translating = new Set();
  const drafts = new Map();
  for (const [region, code, name] of targets) {
    const opt = html('input');
    opt.type = 'checkbox';
    opt.value = region;
    opt.checked = code !== language.value && ['VN', 'MN'].includes(region);
    const label = html('label');
    label.append(opt, marketName(region) + ' · ' + name);
    choices.append(label);
    const market = { region, code, opt };
    markets.push(market);
    opt.onchange = render;
  }
  function render() {
    list.replaceChildren();
    for (const { region, code, opt } of markets) {
      if (!opt.checked) continue;
      const key = language.value + region;
      if (!drafts.has(key)) {
        const panel = html('details', 'country-copy');
        panel.open = true;
        const header = html('summary');
        panel.append(header);
        const fields = new Map();
        const update = () => {
          const count = [...fields.values()].filter((i) => !i.value.trim()).length;
          header.textContent =
            marketName(region) + ' · ' + T('원문 유지') + ' ' + count + ' / ' + originals.length;
        };
        if (code !== language.value) {
          const fill = button(
            '자동 번역',
            async () => {
              let engine;
              fill.disabled = true;
              translating.add(fill);
              create.disabled = true;
              try {
                const missing = [...fields].filter(([, i]) => !i.value.trim());
                if (!missing.length) return;
                engine = await globalThis.Translator.create({
                  sourceLanguage: key.slice(0, 2),
                  targetLanguage: code,
                });
                for (const [s, input] of missing) {
                  if (!input.isConnected) break;
                  const text = await engine.translate(s);
                  if (!input.value.trim()) input.value = text;
                  update();
                }
              } catch {
                body.querySelector('.error').textContent = T(
                  '자동 번역을 지원하지 않는 줄은 직접 입력해 주세요.',
                );
              } finally {
                engine?.destroy();
                fill.disabled = false;
                translating.delete(fill);
                create.disabled = !!translating.size || !list.childElementCount;
              }
            },
            'globe',
          );
          if (globalThis.Translator) panel.append(fill);
        }
        for (const s of originals) {
          const label = html('label'),
            input = html('textarea');
          label.textContent = s;
          input.dir = 'auto';
          input.rows = 2;
          input.placeholder = T('원문 유지');
          input.value = language.value === code ? '' : glossary(s, language.value, code) || '';
          input.oninput = update;
          label.append(input);
          panel.append(label);
          fields.set(s, input);
        }
        update();
        drafts.set(key, { panel, fields });
      }
      list.append(drafts.get(key).panel);
    }
    create.disabled = !!translating.size || !list.childElementCount;
  }
  const create = action('시안 만들기', async () => {
    const queue = markets
      .filter((m) => m.opt.checked)
      .map(({ region }) => ({
        region,
        translations: new Map(
          [...drafts.get(language.value + region).fields].map(([s, i]) => [s, i.value.trim()]),
        ),
      }));
    if (!queue.length) return;
    choices.inert = list.inert = true;
    try {
      await ctx.saveOriginal();
      await document.fonts.ready;
    } finally {
      choices.inert = list.inert = false;
    }
    list.replaceChildren();
    choices.remove();
    create.remove();
    body.querySelector('.error').textContent = '';
    const status = html('p', 'dialog-note');
    list.before(status);
    let complete = 0;
    for (const { region, translations } of queue) {
      status.textContent = T('저장 중') + ' · ' + marketName(region);
      try {
        let warnings = 0;
        const pages = [];
        for (const source of doc.pages) {
          const page = translated(source, translations);
          warnings += review([page]).length;
          const svgRef = await window.HanpassDesignStorage.save(serialize(page.svg));
          pages.push({ name: page.name, svgRef });
        }
        const result = await ctx.saveEdition(region, pages);
        const open = action('열기', () => ctx.openEdition(result), 'neutralWeak');
        const row = html('div', 'edition-result');
        const pending = [...translations.values()].filter((v) => !v).length;
        const text = html('span');
        text.textContent =
          marketName(region) + ' · ' + T('원문 유지') + ' ' + pending + ' · ' + T('검토') + ' ' + warnings;
        row.append(text, open);
        list.append(row);
        complete++;
      } catch (e) {
        const error = html('p', 'error');
        error.textContent = marketName(region) + ' · ' + T(e.message);
        list.append(error);
      }
    }
    status.textContent = T('저장 완료') + ' ' + complete + ' / ' + queue.length;
  });
  language.onchange = render;
  body.querySelector('.dialog-actions').append(create);
  render();
}
