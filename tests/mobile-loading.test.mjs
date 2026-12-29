import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('watermark editor serves one render-blocking stylesheet and preloads existing hero assets',()=>{
 for(const file of ['index.html','video.html']){
  const h=read(file);
  assert.equal((h.match(/<link rel="stylesheet"/g)||[]).length,1);
  assert.match(h,/tool-styles\.css\?v=\d+/);
  assert.ok(Number(h.match(/tool-styles\.css\?v=(\d+)/)[1])>=76);
  assert.match(h,/rel="preload" as="image" href="\.\/assets\/mountain-study\.webp" fetchpriority="high"/);
  assert.match(h,/rel="preload" as="font" href="\.\/assets\/fonts\/BarlowCondensed-SemiBold\.woff2"/);
  assert.match(h,/body class="watermark-page (image|video)-page dark-theme"/);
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
