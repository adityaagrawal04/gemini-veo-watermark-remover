import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('legacy migration stubs do not load render-blocking resources',()=>{
 for(const file of ['index.html','video.html']){
  const h=read(file);
  assert.match(h,/http-equiv="refresh" content="0; url=https:\/\/gemini-veo-watermark-remover\.pages\.dev\//);
  assert.doesNotMatch(h,/<link rel="stylesheet"|rel="preload"|<script\b|<iframe\b/i);
 }
 assert.ok(fs.statSync(new URL('../assets/mountain-study.webp',import.meta.url)).size<fs.statSync(new URL('../assets/mountain-study.jpg',import.meta.url)).size);
 assert.ok(fs.statSync(new URL('../assets/fonts/BarlowCondensed-SemiBold.woff2',import.meta.url)).size<fs.statSync(new URL('../assets/fonts/BarlowCondensed-SemiBold.ttf',import.meta.url)).size);
 assert.match(read('tool-styles.css'),/content-visibility:auto/);
});
test('matcher is imported only when media processing requires it',()=>{
 const s=read('src/app.js');
 assert.doesNotMatch(s,/import\s+\{createVideoMatcher,constrainFlatEdge\}/);
 assert.match(s,/await import\('\.\/video-match\.js\?v=68'\)/);
});
