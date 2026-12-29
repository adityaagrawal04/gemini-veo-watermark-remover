import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const base='https://mradityaagrawal.github.io/gemini-veo-watermark-remover/';
const destination='https://gemini-veo-watermark-remover.pages.dev';
const routes={
  "index.html": "/",
  "video.html": "/video",
  "metadata.html": "/metadata",
  "privacy.html": "/privacy",
  "about.html": "/about",
  "contact.html": "/contact",
  "terms-of-service.html": "/terms-of-service",
  "disclaimer.html": "/disclaimer",
  "video-export-troubleshooting.html": "/video-export-troubleshooting",
  "remove-photo-location-metadata.html": "/remove-photo-location-metadata",
  "image-format-guide.html": "/image-format-guide",
  "gemini-nano-banana-watermark-guide.html": "/gemini-nano-banana-watermark-guide",
  "google-flow-veo-video-guide.html": "/google-flow-veo-video-guide",
  "batch-media-editing-guide.html": "/batch-media-editing-guide",
  "clearlayer-video-performance.html": "/video-performance",
  "compare-local-watermark-metadata-removers.html": "/compare-local-watermark-metadata-removers",
  "metadata-editor.html": "/editor/metadata-editor"
};
test('all 16 public legacy sitemap pages forward to matching production canonicals',()=>{
 const urls=[...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
 const publicPages=Object.keys(routes).filter(p=>p!=='metadata-editor.html');
 assert.equal(urls.length,16);assert.equal(new Set(urls).size,16);
 assert.deepEqual(new Set(urls),new Set(publicPages.map(p=>base+(p==='index.html'?'':p))));
 for (const p of publicPages) assert.doesNotMatch(read(p),/<meta[^>]+name="robots"[^>]+noindex/i,p);
 assert.match(read('robots.txt'),/Allow: \//);
 assert.ok(read('robots.txt').includes('Sitemap: '+base+'sitemap.xml'));
 assert.ok(read('robots.txt').includes('Sitemap: '+destination+'/sitemap.xml'));
 assert.doesNotMatch(urls.join('\n'),/metadata-editor|ad-panel|adityaagrawal04/);
});
test('static migration pages contain instant redirect, matching canonical and accessible fallback without scripts or ads',()=>{
 for(const [p,path] of Object.entries(routes)){
  const html=read(p),url=destination+path;
  assert.ok(html.includes('http-equiv="refresh" content="0; url='+url+'"'),p);
  assert.ok(html.includes('rel="canonical" href="'+url+'"'),p);
  assert.ok(html.includes('<a href="'+url+'">'),p);
  assert.equal((html.match(/<h1\b/gi)||[]).length,1,p);
  assert.doesNotMatch(html,/<script\b|<iframe\b|<form\b/i,p);
  assert.match(html,/name="referrer" content="no-referrer"/);
 }
 assert.match(read('metadata-editor.html'),/noindex,nofollow/);
 assert.match(read('ad-panel.html'),/noindex,nofollow/);
 assert.match(read('index.html'),/name="monetag" content="97490de06530a2ff6aca168a79031bf8"/);
 assert.match(read('googlec91953bbb5a0c4a7.html'),/google-site-verification: googlec91953bbb5a0c4a7\.html/);
});
test('migration preserves legacy licensing documents and links',()=>{
 assert.match(read('LICENSE'),/New original additions and/);assert.match(read('LICENSE'),/does not withdraw or restrict/);
 assert.match(read('LICENSE-MIT-LEGACY.md'),/MIT License/);assert.match(read('THIRD-PARTY-NOTICES.md'),/Mozilla Public License 2.0/);
 for(const p of Object.keys(routes)){const html=read(p);assert.match(html,/LICENSE-MIT-LEGACY\.md/);assert.match(html,/THIRD-PARTY-NOTICES\.md/);}
});
