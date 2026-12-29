import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {spawnSync} from 'node:child_process';
const root=new URL('../',import.meta.url);const read=f=>fs.readFileSync(new URL(f,root),'utf8');
test('Cloudflare public build contains discovery pages and single-domain isolated workspace',()=>{
 const run=spawnSync(process.execPath,['scripts/build-cloudflare-public.mjs'],{cwd:root,encoding:'utf8'});assert.equal(run.status,0,run.stderr);
 const output=new URL('dist-public/',root); const names=fs.readdirSync(output); const pages=names.filter(n=>n.endsWith('.html')&&!/^google[a-z0-9]+\.html$/i.test(n));
 assert.equal(pages.length,17);
 assert.deepEqual(fs.readdirSync(new URL('src/',output)).sort(),['appearance.js','public-ads.js','public-guide-redesign.js','public-navigation.js','public-redesign.js','workspace.js']);
 assert.equal(fs.existsSync(new URL('metadata-editor.html',output)),false);
 assert.equal(fs.existsSync(new URL('vendor/mediabunny.min.mjs',output)),false);
 const sitemap=read('dist-public/sitemap.xml');const urls=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);assert.equal(new Set(urls).size,16);
 for(const u of urls){let p=new URL(u);assert.equal(p.origin,'https://gemini-veo-watermark-remover.pages.dev');const page=p.pathname==='/'?'index.html':p.pathname.slice(1)+'.html';const h=read('dist-public/'+page);assert.match(h,/rel="canonical"/);assert.ok(h.includes(u),page);assert.doesNotMatch(h,/<input\b[^>]*type\s*=\s*["']?file\b/i);assert.doesNotMatch(h,/12564262|97490de06530a2ff6aca168a79031bf8|src\/metadata-guide-ads\.js|src\/app\.js/);assert.match(h,/\.css\?v=[0-9a-f]{12}/);for(const [,src] of h.matchAll(/<script\b[^>]*src="([^"]+)"/g)){assert.ok(src.startsWith('./src/'),src);assert.ok(fs.existsSync(new URL(src.split('?')[0],output)),src);}}
 for(const [p,mode] of [['index.html','image'],['video.html','video'],['metadata.html','metadata']]) {const h=read('dist-public/'+p);assert.ok(h.includes('/workspace?tool='+mode));assert.doesNotMatch(h,/href="https:\/\/clearlayer-studio\.pages\.dev/);}
 assert.match(read('dist-public/index.html'),/3519f5ee10b618d093e291fd713778c6/);
 assert.match(read('dist-public/src/public-ads.js'),/12591321/);
 assert.match(read('dist-public/src/public-ads.js'),/globalPrivacyControl/);assert.match(read('dist-public/src/public-ads.js'),/ads.*off/);assert.match(read('dist-public/src/public-ads.js'),/input\[type=file\]/);
 assert.match(read('dist-public/_headers'),/X-Frame-Options: DENY/);assert.match(read('dist-public/_redirects'),/\/workspace\?tool=metadata/);assert.doesNotMatch(read('dist-public/_redirects'),/https:\/\//);
 const shell=read('dist-public/workspace.html');assert.match(shell,/sandbox="allow-scripts allow-same-origin allow-downloads"/);assert.doesNotMatch(shell,/public-ads|nap5k|input\b[^>]*type="file"/);assert.match(shell,/frame-src https:\/\/clearlayer-studio.pages.dev/);assert.match(read('dist-public/src/workspace.js'),/e.origin!==origin\|\|e.source!==frame.contentWindow/);
 assert.match(read('dist-public/cinema.css'),/#141821/);
 for(const [f,mode] of [['index.html','image'],['video.html','video'],['metadata.html','metadata']]){const h=read('dist-public/'+f);assert.match(h,new RegExp('data-mode="'+mode+'"'));assert.match(h,/class="hero-grid"|class="container hero-grid"/);assert.match(h,/demo-canvas/);assert.match(h,/Illustrative sample only/);assert.doesNotMatch(h,/AVG ΔE|local-preview-input/);}
 assert.match(read('dist-public/src/public-redesign.js'),/getContext\('webgl'/);assert.match(read('dist-public/src/public-ads.js'),/location.hostname==='gemini-veo-watermark-remover.pages.dev'/);
});
