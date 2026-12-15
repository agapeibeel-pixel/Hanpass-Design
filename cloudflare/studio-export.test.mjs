import {test} from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';
const c={module:{exports:{}},TextEncoder,Blob,Uint8Array,DataView};vm.runInNewContext(readFileSync(new URL('../dist/studio-export.js',import.meta.url),'utf8'),c);const {zip,crc}=c.module.exports;
test('ZIP directory points at intact UTF-8 named files and valid CRC',async()=>{const bytes=new TextEncoder().encode('original svg contents'),files=[{name:'디자인_ko.svg',bytes},{name:'design_en.svg',bytes}];const output=new Uint8Array(await zip(files).arrayBuffer()),v=new DataView(output.buffer),end=output.length-22;assert.equal(v.getUint32(end,true),0x06054b50);assert.equal(v.getUint16(end+10,true),2);let offset=v.getUint32(end+16,true);for(const f of files){assert.equal(v.getUint32(offset,true),0x02014b50);const n=v.getUint16(offset+28,true),local=v.getUint32(offset+42,true);assert.equal(new TextDecoder().decode(output.slice(offset+46,offset+46+n)),f.name);assert.equal(v.getUint32(local+14,true),crc(bytes));assert.deepEqual(output.slice(local+30+n,local+30+n+bytes.length),bytes);offset+=46+n}});

import {outputSize} from '../dist/export-size.js';
test('PNG dimensions come from the artboard without editor zoom or preview limits', () => {
  const page = {width:1080, height:1350, zoom:0.46};
  assert.deepEqual(outputSize(page), {w:1080,h:1350,supported:true});
  assert.deepEqual(outputSize(page,2), {w:2160,h:2700,supported:true});
  assert.equal(outputSize({width:4000,height:5000},2).supported,false);
  assert.equal(outputSize({width:4900,height:20},2).supported,false);
  assert.equal(outputSize({width:4000,height:6000}).supported,true);
  assert.equal(outputSize({width:4000.1,height:5999.8}).supported,false);
});
