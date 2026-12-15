import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {readSvgFile, prepareSvg, linkedName} from '../dist/svg-source.js';

test('Illustrator soft returns do not invalidate XML or duplicate positioned line breaks', () => {
  const source = '<svg><text><tspan>Việt Nam\x0b</tspan><tspan y="42">한국</tspan></text></svg>';
  assert.match(prepareSvg(source), /Việt Nam<\/tspan><tspan y="42">한국/);
  assert.match(prepareSvg('<svg><text>A\x0bB</text></svg>'), /A\nB/);
});

test('missing namespace bindings, standard Illustrator DTD, external declarations', () => {
  const source = '  <?xml version="1.0"?>\n<!-- Illustrator -->\n' +
    '<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">\n' +
    '<svg viewBox="0 0 1080 1080"><image xlink:href="a.png"/></svg>';
  const fixed = prepareSvg(source);
  assert.match(fixed, /^<\?xml/);
  assert.ok(fixed.includes('xmlns="http://www.w3.org/2000/svg"'));
  assert.ok(fixed.includes('xmlns:xlink="http://www.w3.org/1999/xlink"'));
  assert.equal(prepareSvg(fixed), fixed);
  assert.equal(prepareSvg('<svg xmlns="other"/>'), '<svg xmlns="other"/>');
  assert.throws(() => prepareSvg('<!DOCTYPE svg [<!ENTITY a "text">]><svg/>'), /외부 문서/);
  assert.throws(() => prepareSvg(''), /비어/);
});

test('compressed, UTF-16 and invalid file formats', async () => {
  const source='<svg><text>서울 Việt Nam</text></svg>';
  const bytes=Buffer.from('\uFEFF'+source,'utf16le');
  for(const body of [source, bytes, gzipSync(bytes), gzipSync(source),Buffer.from(bytes).swap16().subarray(2)])
    assert.equal(await readSvgFile(new Blob([body])),source);
  await assert.rejects(readSvgFile(new Blob(['%PDF-1.4'])),/PDF/);
  await assert.rejects(readSvgFile(new Blob([new Uint8Array([0x1f,0x8b,0])])),/압축/);
  await assert.rejects(readSvgFile({size:100000001}),/100MB/);
});

test('sidecar lookup is limited to relative raster filenames', () => {
  assert.equal(linkedName('Links/test%20One-1.png'), 'test One-1.png');
  assert.equal(linkedName('./한패스-2.JPG'), '한패스-2.JPG');
  for (const path of ['https://example.org/a.png','//example.org/a.png','file:///a.png',
    'javascript:a.png','a.svg','../a.png','%2E%2E/a.png','a%00.png','%.webp'])
    assert.equal(linkedName(path),null);
});
