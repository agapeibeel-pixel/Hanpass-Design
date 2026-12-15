// Check the expanded size too, since Illustrator can export gzip-compressed SVG.
const maxBytes = 100_000_000;
const tooLarge = 'SVG 한 장이 100MB를 초과합니다. 사진 용량을 줄여 다시 내보내 주세요.';
async function expand(file) {
  if (!globalThis.DecompressionStream) throw Error('압축을 해제하거나 일반 SVG로 내보내 주세요.');
  const reader = file.stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    let chunk;
    try {
      chunk = await reader.read();
    } catch {
      throw Error('압축된 SVG를 풀 수 없습니다. 일반 SVG로 다시 내보내 주세요.');
    }
    if (chunk.done) return new Blob(chunks);
    size += chunk.value.byteLength;
    if (size > maxBytes) {
      await reader.cancel().catch(() => {});
      throw Error(tooLarge);
    }
    chunks.push(chunk.value);
  }
}

export async function readSvgFile(file) {
  if (file.size > maxBytes) throw Error(tooLarge);
  const magic = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  if (magic[0] === 0x1f && magic[1] === 0x8b) file = await expand(file);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const prefix = new TextDecoder().decode(bytes.subarray(0, 512));
  if (prefix.startsWith('%PDF-')) throw Error('PDF 형식입니다. PDF 호환 Illustrator 원본은 .ai로 선택해 주세요.');
  if ((bytes[0] === 0x89 && prefix.slice(1, 4) === 'PNG') ||
      (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) ||
      /^GIF8|^RIFF....WEBP/.test(prefix))
    throw Error('이미지 파일입니다. Illustrator에서 SVG 형식으로 내보내 주세요.');
  let encoding = 'utf-8';
  if ((bytes[0] === 255 && bytes[1] === 254) || bytes[1] === 0) encoding = 'utf-16le';
  else if ((bytes[0] === 254 && bytes[1] === 255) || bytes[0] === 0) encoding = 'utf-16be';
  else {
    const declared = prefix.trimStart().match(/^<\?xml\s[^?]*\bencoding\s*=\s*["']([^"']+)["']/i);
    if (declared) encoding = declared[1];
  }
  try {
    return new TextDecoder(encoding, { fatal: true }).decode(bytes);
  } catch {
    throw Error('문자 인코딩을 읽을 수 없습니다. SVG를 UTF-8로 내보내 주세요.');
  }
}

export function prepareSvg(source) {
  if (typeof source !== 'string' || !source.trim()) throw Error('SVG 내용이 비어 있습니다.');
  // Illustrator can emit literal vertical tabs for soft returns. XML 1.0
  // forbids them. The following positioned tspan already starts the next line.
  source = source.trimStart().replace(/\x0b(?=<\/(?:tspan|text)>)/g, '').replaceAll('\x0b', '\n');
  source = source.replace(
    /<!DOCTYPE\s+svg\s+PUBLIC\s+["']-\/\/W3C\/\/DTD SVG 1\.[01]\/\/EN["']\s+["']https?:\/\/www\.w3\.org\/[^"'<>\[\]]+["']\s*>/i,
    '',
  );
  if (/<!DOCTYPE|<!ENTITY/i.test(source)) throw Error('외부 문서 선언이 포함된 SVG는 지원하지 않습니다.');
  // Skip comments and processing instructions. Only supply absent root bindings.
  const preamble = /^(?:\s|<!--[\s\S]*?-->|<\?[\s\S]*?\?>)*/.exec(source)[0];
  const body = source.slice(preamble.length);
  if (/^<svg(?=[\s/>])/.test(body)) {
    const root = body.match(/^<svg(?:[^"'<>]|"[^"]*"|'[^']*')*>/)?.[0];
    if (!root) throw Error('SVG 시작 태그가 손상되었습니다. 원본에서 다시 내보내 주세요.');
    const names = root.replace(/"[^"]*"|'[^']*'/g, '');
    let bindings = '';
    if (!/\sxmlns\s*=/.test(names)) bindings += ' xmlns="http://www.w3.org/2000/svg"';
    if (!/\sxmlns:xlink\s*=/.test(names) && body.includes('xlink:href'))
      bindings += ' xmlns:xlink="http://www.w3.org/1999/xlink"';
    if (bindings) source = preamble + '<svg' + bindings + body.slice(4);
  }
  return source;
}

// Resolve only file names supplied by the user. Never request a URL from a design.
export function linkedName(value) {
  try {
    const path = decodeURIComponent(value).normalize('NFC');
    if (/^[\s/]|[:\\?#\x00-\x1f<>]|(?:^|\/)\.\.(?:\/|$)/.test(path)) return null;
    const name = path.split('/').pop();
    return /^.+\.(png|jpe?g|webp)$/i.test(name) ? name : null;
  } catch {
    return null;
  }
}
