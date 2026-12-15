import { initGallery } from './gallery.js';
import { applyTheme } from '/vendor/seed/hanpass.js';
applyTheme();
const $ = (selector) => document.querySelector(selector);
const hero = $('.hero'),
  play = $('#play'),
  captions = $('#captions'),
  guide = $('dialog[aria-labelledby=guide-title]');
const updateGallery = initGallery();
const shots = [...document.querySelectorAll('.shot')];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const language = $('#language');
const languageKey = 'hanpass-cardnews-language';
const translations = [...document.querySelectorAll('[data-en],[data-label]')].map((el) => {
  const attr = el.hasAttribute('data-label');
  const ko = attr ? el.getAttribute('aria-label') : el.textContent;
  return (english) => {
    if (attr) el.setAttribute('aria-label', english ? el.dataset.label : ko);
    else el.textContent = english ? el.dataset.en : ko;
  };
});
let paused = reduced.matches,
  index = 0,
  engine,
  last,
  frame,
  gesture,
  timer = 0;
let mouseX = 0,
  mouseY = 0,
  drag = 0;
function syncPlay() {
  play.classList.toggle('paused', paused);
  const label = language.value === 'en' ? (paused ? 'Play' : 'Pause') : paused ? '자동 재생' : '일시 정지';
  play.setAttribute('aria-label', label);
  play.title = label;
  captions.setAttribute('aria-live', paused ? 'polite' : 'off');
}
function localize() {
  const english = language.value === 'en';
  document.documentElement.lang = language.value;
  document.title = english ? 'Hanpass Design Studio' : '한패스 디자인 스튜디오 · Hanpass Design';
  translations.forEach((apply) => apply(english));
  updateGallery(english);
  syncPlay();
}
try {
  if (localStorage.getItem(languageKey) === 'en') language.value = 'en';
} catch {}
localize();
language.onchange = () => {
  localize();
  try {
    localStorage.setItem(languageKey, language.value);
  } catch {}
};

const menu = $('#menu'),
  nav = $('nav');
function menuOpen(open) {
  nav.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
}
menu.onclick = () => menuOpen(!nav.classList.contains('open'));
document.addEventListener('click', (e) => {
  if (!menu.contains(e.target)) menuOpen(false);
});
$('#guide').onclick = () => {
  menuOpen(false);
  guide.showModal();
  stop();
};
guide.addEventListener('click', (e) => {
  const r = guide.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) guide.close();
});
guide.addEventListener('close', () => {
  if (menu.offsetWidth) menu.focus();
  resume();
});

const fill = $('.track i');
function show(direction) {
  const next = (index + direction + shots.length) % shots.length;

  const previous = shots[index];
  previous.classList.remove('current');
  captions.children[index].hidden = true;
  index = next;
  shots[index].classList.add('current');
  captions.children[index].hidden = false;
  $('#number').textContent = String(index + 1).padStart(2, '0');

  engine?.begin_scene(index);
  timer = 0;
  render();
  resume();
}
function render() {
  fill.style.transform = 'scaleX(' + Math.min(1, engine?.timeline() ?? timer / 8) + ')';
  for (const [i, shot] of shots.entries()) {
    if (!engine || reduced.matches) {
      shot.firstElementChild.style.transform = '';
      continue;
    }
    // The Illustrator masks never move or stretch. Pan only the underlying photo.
    const depth = [1, -1, 0.8][i];
    const x = engine.camera_x() * depth * 75;
    const y = engine.camera_y() * depth * 75;
    const scale = engine.zoom(i) + 0.035 + engine.emphasis(i) * 0.012;
    shot.firstElementChild.style.transform = `translate(${x}%, ${y}%) scale(${scale})`;
  }
  $('.copy').style.transform = engine && !reduced.matches ? 'translateX(' + engine.offset() * 22 + 'px)' : '';
}
function tick(now) {
  frame = null;
  const dt = last == null ? 0 : Math.min((now - last) / 1000, 0.08);
  last = now;
  const playing = !paused && !gesture;
  if (engine) engine.advance(dt, mouseX, mouseY, drag, playing ? 1 : 0);
  else if (playing) timer += dt;
  if ((engine?.timeline() ?? timer / 8) >= 1 && playing) show(1);
  else render();
  const moving =
    engine && !reduced.matches && (engine.emphasis(index) < 0.9999 || Math.abs(engine.offset()) > 0.0001);
  if (!paused || gesture || moving) resume();
}
function stop() {
  cancelAnimationFrame(frame);
  frame = null;
  last = null;
}
function resume() {
  if (!frame && inView && !document.hidden && !document.querySelector('dialog[open]'))
    frame = requestAnimationFrame(tick);
}
function pause(state) {
  paused = state;
  syncPlay();
  stop();
  resume();
}
play.onclick = () => pause(!paused);
$('#prev').onclick = () => show(-1);
$('#next').onclick = () => show(1);
document.addEventListener('visibilitychange', () => (document.hidden ? stop() : resume()));
reduced.onchange = () => {
  pause(reduced.matches);
  render();
};
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && nav.classList.contains('open')) {
    menuOpen(false);
    menu.focus();
  }
  if (
    document.querySelector('dialog[open]') ||
    e.target.closest('#gallery') ||
    e.target === language ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey
  )
    return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    show(e.key === 'ArrowRight' ? 1 : -1);
  }
});
hero.onpointerdown = (e) => {
  if (!e.isPrimary || e.button || e.target.closest('a,button')) return;
  hero.setPointerCapture(e.pointerId);
  gesture = { id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp };
  resume();
};
hero.onpointermove = (e) => {
  if (!e.isPrimary) return;
  if (gesture) drag = Math.max(-1, Math.min(1, ((e.clientX - gesture.x) / hero.clientWidth) * 3));
  else if (e.pointerType === 'mouse') {
    const box = hero.getBoundingClientRect();
    mouseX = (2 * (e.clientX - box.x)) / box.width - 1;
    mouseY = (2 * (e.clientY - box.y)) / box.height - 1;
  }
};
hero.onpointerleave = () => {
  mouseX = mouseY = 0;
};
hero.onpointerup = (e) => {
  if (e.pointerId !== gesture?.id) return;
  const dx = e.clientX - gesture.x,
    dt = Math.max(e.timeStamp - gesture.time, 60);
  const delta = dx / hero.clientWidth;
  if (Math.abs(dx) > 22 && Math.abs(dx) > Math.abs(e.clientY - gesture.y)) {
    const step = engine
      ? engine.direction(delta, (delta * 1000) / dt)
      : Math.abs(delta) > 0.07
        ? -Math.sign(delta)
        : 0;
    if (step) show(step);
  }
  gesture = null;
  drag = 0;
};
hero.onlostpointercapture = (e) => {
  if (e.pointerId === gesture?.id) {
    gesture = null;
    drag = 0;
  }
};
let inView = true;
new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting;
  if (inView) resume();
  else stop();
}).observe(hero);
$('#preview').addEventListener('close', resume);
play.hidden = false;
resume();
// Keep navigation and the carousel usable even if a browser disables WebAssembly.
async function loadMotion() {
  try {
    const response = await fetch('/intro/motion.wasm');
    if (!response.ok) return;
    const { instance } = await WebAssembly.instantiate(await response.arrayBuffer());
    engine = instance.exports;
    engine.begin_scene(index);
    resume();
  } catch {
    /* Use the timer and discrete touch controls. */
  }
}
loadMotion();
