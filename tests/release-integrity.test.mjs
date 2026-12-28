import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('16 public sitemap entries, canonical to the deployed project; private editor excluded',()=>{
 const urls=[...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
 const base='https://adityaagrawal04.github.io/gemini-veo-watermark-remover/';
 assert.equal(urls.length,16);assert.equal(new Set(urls).size,16);
 for(const u of urls){assert.ok(u.startsWith(base));const p=u.slice(base.length)||'index.html';const html=read(p);assert.ok(html.includes('rel="canonical" href="'+u+'"')||html.includes('href="'+u+'" rel="canonical"'),p);assert.equal((html.match(/<h1\b/gi)||[]).length,1,p);assert.doesNotMatch(html,/<meta[^>]+name="robots"[^>]+noindex/i);}
 assert.doesNotMatch(urls.join('\n'),/metadata-editor|ad-panel/);assert.match(read('metadata-editor.html'),/noindex/);assert.match(read('ad-panel.html'),/noindex/);
});
test('visible search-focused hero and client mode routing',()=>{
 assert.match(read('index.html'),/<h1>Gemini &amp; Nano Banana<br><em>Image watermark remover<\/em>/);
 assert.match(read('video.html'),/<h1>Veo &amp; Google Flow<br><em>Video watermark remover<\/em>/);
 const nav=read('src/navigation.js');assert.match(nav,/Video watermark remover/);assert.match(nav,/Image watermark remover/);assert.match(nav,/clearlayer\.ads\.off/);
});
test('new licensing notice preserves legacy grant and removes blanket open-source claims',()=>{
 assert.match(read('LICENSE'),/New original additions and/);assert.match(read('LICENSE'),/does not withdraw or restrict/);
 assert.match(read('LICENSE-MIT-LEGACY.md'),/MIT License/);assert.match(read('THIRD-PARTY-NOTICES.md'),/Mozilla Public License 2.0/);
 for(const f of ['index.html','video.html','metadata.html','privacy.html','about.html','terms-of-service.html']){const html=read(f);assert.doesNotMatch(html,/Original application code MIT licensed|An open-source project maintained by/);assert.match(html,/LICENSE-MIT-LEGACY\.md/);}
});
