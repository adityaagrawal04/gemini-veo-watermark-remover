import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {spawnSync} from 'node:child_process';
const root=new URL('../',import.meta.url);const read=f=>fs.readFileSync(new URL(f,root),'utf8');
test('private Cloudflare build retains real editor without monetization, noindex, redesigned interface',()=>{
 const r=spawnSync(process.execPath,['scripts/build-cloudflare-editor.mjs'],{cwd:root,encoding:'utf8'});assert.equal(r.status,0,r.stderr);
 const output=new URL('dist-editor/',root);const all=fs.readdirSync(new URL('src/',output));for(const p of ['ads-config.js','ad-panel.js','metadata-guide-ads.js','public-ads.js'])assert.ok(!all.includes(p),p);
 for(const f of ['index.html','video.html','metadata-editor.html']){const s=read('dist-editor/'+f);assert.match(s,/<input[^>]*type="file"/);assert.match(s,/noindex,nofollow/);assert.match(s,/editor-redesign\.css\?v=[0-9a-f]{12}/);assert.doesNotMatch(s,/src="[^"]*(?:nap5k|metadata-guide-ads|ad-panel|public-ads)\.js|name="monetag"/);assert.match(s,/frame-src 'none'/);}
 for(const f of ['src/app.js','src/video.js','src/engine.js','src/metadata-app.js','src/metadata.js','src/deep-overlap.js','vendor/mediabunny.min.mjs'])assert.deepEqual(fs.readFileSync(new URL(f,root)),fs.readFileSync(new URL('dist-editor/'+f,root)),f);
 assert.equal(fs.existsSync(new URL('sitemap.xml',output)),false);assert.match(read('dist-editor/robots.txt'),/Disallow: \//);assert.match(read('dist-editor/_headers'),/X-Robots-Tag: noindex/);assert.match(read('dist-editor/_headers'),/frame-ancestors https:\/\/gemini-veo-watermark-remover.pages.dev/);assert.doesNotMatch(read('dist-editor/_headers'),/X-Frame-Options: DENY/);assert.match(read('dist-editor/index.html'),/embed-bridge\.js/);
});
