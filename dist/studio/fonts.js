// Keep the designer's fonts first. Use the bundled Korean, Vietnamese and
// Cyrillic typeface before the browser chooses a device-specific sans face.
export function fontStack(family) {
  if (/\bPretendard\b/i.test(family)) return family;
  const generic = /(^|,\s*)(sans-serif|system-ui|serif|monospace|cursive|fantasy)\s*$/i.exec(family);
  if (!generic) return family + ', Pretendard, sans-serif';
  if (!/^(sans-serif|system-ui)$/i.test(generic[2])) return family;
  return family.slice(0, generic.index) + generic[1] + 'Pretendard, ' + generic[2];
}
export function prepareFonts(svg) {
  for (const el of svg.querySelectorAll('[font-family]')) {
    const name = el.getAttribute('font-family').trim();
    if (name) el.setAttribute('font-family', fontStack(name));
  }
  for (const el of svg.querySelectorAll('text')) {
    if (!el.closest('[font-family]')) el.setAttribute('font-family', 'Pretendard, sans-serif');
  }
}
