import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guide } from '../dist/card-layout.js';

test('recognizes Illustrator paragraph guides from individual row positions', () => {
  const row=(x,width)=>({x,width,size:58});
  assert.equal(guide([row(0,833),row(-12.6,851)],412),'middle');
  assert.equal(guide([row(20,400),row(20,650)],350),'start');
  assert.equal(guide([row(50,600),row(210,440)],350),'end');
  assert.equal(guide([row(20,150),row(300,250)],350),'start');
  assert.equal(guide([row(0,1080)],540),'middle');
  assert.equal(guide([row(0,400)],540),'start');
});
