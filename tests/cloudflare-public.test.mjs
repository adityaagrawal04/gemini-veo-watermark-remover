import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {spawnSync} from 'node:child_process';
const root=new URL('../',import.meta.url);const read=f=>fs.readFileSync(new URL(f,root),'utf8');
test('Cloudflare public build contains one public deployment contains discovery, isolated advertising, and local editor',()=>{
 const run=spawnSync(process.execPath,['scripts/build-cloudflare-public.mjs'],{cwd:root,encoding:'utf8'});assert.equal(run.status,0,run.stderr);
 const output=new URL('dist-public/',root); const names=fs.readdirSync(output); const pages=names.filter(n=>n.endsWith('.html')&&!/^google[a-z0-9]+\.html$/i.test(n));
 assert.equal(pages.length,21);
 assert.deepEqual(fs.readdirSync(new URL('src/',output)).sort(),['ad-slot.js','appearance.js','direct-video-picker.js','ga4.js','public-ads.js','public-guide-redesign.js','public-navigation.js','public-redesign.js','workspace.js']);
 assert.equal(fs.existsSync(new URL('metadata-editor.html',output)),false);
 assert.equal(fs.existsSync(new URL('vendor/mediabunny.min.mjs',output)),false);
 const sitemap=read('dist-public/sitemap.xml');const urls=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);assert.equal(new Set(urls).size,18);
 for(const u of urls){let p=new URL(u);assert.equal(p.origin,'https://gemini-veo-watermark-remover.pages.dev');const page=p.pathname==='/'?'index.html':p.pathname.slice(1)+'.html';const h=read('dist-public/'+page);assert.match(h,/rel="canonical"/);assert.ok(h.includes(u),page);assert.doesNotMatch(h,/<input\b[^>]*type\s*=\s*["']?file\b/i);assert.doesNotMatch(h,/12564262|97490de06530a2ff6aca168a79031bf8|src\/metadata-guide-ads\.js|src\/app\.js/);assert.match(h,/\.css\?v=[0-9a-f]{12}/);for(const [,src] of h.matchAll(/<script\b[^>]*src="([^"]+)"/g)){assert.ok(src.startsWith('./src/'),src);assert.ok(fs.existsSync(new URL(src.split('?')[0],output)),src);}}
 for(const [p,mode] of [['index.html','image'],['video.html','video'],['metadata.html','metadata']]) {const h=read('dist-public/'+p);assert.ok(h.includes(mode==='metadata'?'/editor/metadata-editor.html#file-desk':'/editor/#'+mode));assert.doesNotMatch(h,/href="https:\/\/clearlayer-studio\.pages\.dev/);}
 assert.match(read('dist-public/index.html'),/3519f5ee10b618d093e291fd713778c6/);
 assert.match(read('dist-public/src/ad-slot.js'),/328755/);assert.match(read('dist-public/src/ad-slot.js'),/quge5\.com\/88\/tag\.min\.js/);assert.doesNotMatch(read('dist-public/src/public-ads.js'),/nap5k|quge5|dataset.zone/);assert.match(read('dist-public/src/public-ads.js'),/setAttribute\('sandbox','allow-scripts'\)/);
 assert.match(read('dist-public/ad-slot.html'),/content="328755"/);
 assert.doesNotMatch(read('dist-public/src/ad-slot.js'),/12591321|nap5k/);
 assert.match(read('dist-public/privacy.html'),/Multitag loads from quge5.com/);
 const publicAds=read('dist-public/src/public-ads.js');
 assert.match(publicAds,/https:\/\/uplcm\.com\/4\/12600385/);
 assert.match(publicAds,/link.target='_blank'/);assert.match(publicAds,/sponsored nofollow noopener noreferrer/);
 assert.match(publicAds,/link.referrerPolicy='no-referrer'/);assert.match(publicAds,/Open sponsored offer in a new tab/);
 assert.doesNotMatch(publicAds,/window\.open|link\.click\(/);
 assert.match(read('dist-public/privacy.html'),/only when you choose that link/);
 assert.match(read('dist-public/src/public-ads.js'),/ad-slot.html\?v=3#/);
 assert.match(read('dist-public/index.html'),/public-ads.js\?v=[0-9a-f]{12}/);
 assert.match(read('dist-public/src/public-ads.js'),/globalPrivacyControl/);assert.match(read('dist-public/src/public-ads.js'),/ads.*off/);assert.match(read('dist-public/src/public-ads.js'),/input\[type=file\]/);
 assert.match(read('dist-public/_headers'),/X-Frame-Options: DENY/);assert.match(read('dist-public/_redirects'),/\/editor\/metadata-editor/);assert.doesNotMatch(read('dist-public/_redirects'),/https:\/\//);
 const headers=read('dist-public/_headers');assert.match(headers,/sandbox allow-scripts; frame-ancestors 'self'/);assert.match(headers,/worker-src 'none'/);assert.equal(fs.existsSync(new URL('sw.js',output)),false);assert.match(headers,/\/editor\/\*[\s\S]*?frame-src 'none'/);
 assert.match(read('dist-public/index.html'),/script-src 'self' https:\/\/www\.googletagmanager\.com;/);assert.doesNotMatch(read('dist-public/index.html'),/script-src 'self' https:;/);
 for(const p of ['index.html','video.html','metadata-editor.html']){const h=read('dist-public/editor/'+p);assert.match(h,/<input[^>]*type="file"/);assert.match(h,/frame-src 'none'/);assert.match(h,/noindex,nofollow/);assert.doesNotMatch(h,/embed-bridge|public-ads|nap5k|quge5|uplcm|ad-panel\.js|name="monetag"/);}
 for(const f of ['src/app.js','src/video.js','src/engine.js','src/metadata-app.js','src/metadata.js','src/deep-overlap.js','vendor/mediabunny.min.mjs'])assert.deepEqual(fs.readFileSync(new URL(f,root)),fs.readFileSync(new URL('dist-public/editor/'+f,root)),f);
 assert.equal(fs.existsSync(new URL('editor/src/ad-panel.js',output)),false);
 assert.equal(fs.existsSync(new URL('editor/src/embed-bridge.js',output)),false);
 for(const [mode,page,label] of [['video','video.html','CHOOSE VIDEO'],['image','index.html','CHOOSE IMAGE'],['metadata','metadata.html','CHOOSE FILES']]){
  const direct=read('dist-public/'+page),workbench=read('dist-public/workbench/'+mode+'.html');
  assert.ok(direct.includes('data-direct-'+mode+'-picker'));assert.ok(direct.includes(label));
  assert.match(direct,new RegExp('src="/workbench/'+mode+'\\.html\\?release=[a-f0-9]{16}"'));
  assert.doesNotMatch(direct,/<input\b[^>]*type\s*=\s*["']?file\b/i);
  assert.match(workbench,/embedded-video/);assert.match(workbench,/<input[^>]*type="file"/);
  assert.match(workbench,/noindex,nofollow/);
  assert.doesNotMatch(workbench,/public-ads|nap5k|quge5|uplcm|ad-panel\.js|name="monetag"/);
  const entry=workbench.match(/src="(\/editor\/releases\/[0-9a-f]{16}\/src\/(?:app|metadata-app)\.js)"/)?.[1];assert.ok(entry);
  const release=entry.split('/src/')[0];
  for(const f of ['src/patch-fit.js','src/persistent-overlay.js','src/video.js','src/app.js','vendor/mediabunny.min.mjs','assets/sparkle-48.png'])assert.deepEqual(fs.readFileSync(new URL('dist-public'+release+'/'+f,root)),fs.readFileSync(new URL('dist-public/editor/'+f,root)));
  assert.ok(!workbench.includes('src="/editor/src/'));
 }
 assert.match(headers,/\/workbench\/\*[\s\S]*?X-Frame-Options: SAMEORIGIN[\s\S]*?frame-ancestors 'self'/);
 assert.doesNotMatch(sitemap,/workbench/);
 assert.match(read('dist-public/src/direct-video-picker.js'),/picker\.click\(\)/);

 const allHtml=[...pages,...['editor/index.html','editor/video.html','editor/metadata-editor.html']];
 for(const p of allHtml)assert.doesNotMatch(read('dist-public/'+p),/clearlayer-studio\.pages\.dev/);

 const brand='Gemini Veo Watermark Remover';
 const allTitles=new Set();
 for(const u of urls){const p=new URL(u);const name=p.pathname==='/'?'index.html':p.pathname.slice(1)+'.html';const h=read('dist-public/'+name);assert.doesNotMatch(h,/\bClearLayer\b/);assert.ok(h.includes('<meta property="og:site_name" content="'+brand+'">'));assert.ok(h.includes('rel="canonical" href="'+u+'"'));const title=h.match(/<title>(.*?)<\/title>/)?.[1];assert.ok(title&&!allTitles.has(title));allTitles.add(title);}
 const json=[...read('dist-public/index.html').matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)].map(x=>JSON.parse(x[1]));
 assert.deepEqual(json.find(x=>x['@type']==='WebSite'),{'@context':'https://schema.org','@type':'WebSite','@id':'https://gemini-veo-watermark-remover.pages.dev/#website',name:brand,url:'https://gemini-veo-watermark-remover.pages.dev/'});
 assert.match(read('dist-public/_redirects'),/clearlayer-video-performance \/video-performance 301/);assert.ok(urls.includes('https://gemini-veo-watermark-remover.pages.dev/video-performance'));assert.equal(fs.existsSync(new URL('clearlayer-video-performance.html',output)),false);
 for(const f of ['editor/index.html','editor/video.html','editor/metadata-editor.html','privacy.html','terms-of-service.html','disclaimer.html','about.html'])assert.doesNotMatch(read('dist-public/'+f),/\bClearLayer\b/);
 // Search crawlability, guide visuals and stylesheet optimization.
 assert.equal((sitemap.match(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/g)||[]).length,18);
 const lastmod=new Map([...sitemap.matchAll(/<loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod>/g)].map(m=>[m[1],m[2]]));
 assert.equal((sitemap.match(/<image:loc>/g)||[]).length,9);
 const images=new Set();let guideCount=0;
 for(const u of urls){
  const p=new URL(u),f=p.pathname==='/'?'index.html':p.pathname.slice(1)+'.html',h=read('dist-public/'+f);
  assert.equal((h.match(/<h1\b/g)||[]).length,1,f);assert.match(h,/href="\/guides"/);assert.doesNotMatch(h,/<meta[^>]*name="robots"[^>]*noindex/i);
  const tags=[...h.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)].map(m=>JSON.parse(m[1]));
  const a=tags.find(x=>x['@type']==='Article');
  if(a){guideCount++;assert.equal(a.mainEntityOfPage,u);assert.equal(a.dateModified,lastmod.get(u));assert.ok(h.includes('time datetime="'+a.dateModified+'"'));const im=a.image[0];assert.equal(im.width,1200);assert.equal(im.height,675);assert.ok(!images.has(im.url));images.add(im.url);const path=new URL(im.url).pathname;assert.ok(h.includes('src="'+path+'"'));assert.match(h,new RegExp('src="'+path+'".*?alt="[^"]+"'));assert.ok(fs.statSync(new URL('dist-public'+path,root)).size<=115000);}
  if(!['index.html','video.html','metadata.html'].includes(f)){assert.equal((h.match(/<link rel="stylesheet"/g)||[]).length,1,f);assert.match(h,/guide-styles\.css\?v=[0-9a-f]{12}/);}
 }
 assert.equal(guideCount,9);assert.equal(images.size,9);assert.match(read('dist-public/404.html'),/noindex,follow/);assert.doesNotMatch(sitemap,/404|ad-slot|\/editor\//);assert.match(read('dist-public/404.html'),/Page not found/);
 assert.match(read('dist-public/cinema.css'),/#141821/);
 assert.match(read('dist-public/index.html'),/<title>Gemini Watermark Remover/);
 assert.match(read('dist-public/video.html'),/<title>Gemini Video Watermark Remover/);
 assert.match(read('dist-public/video-export-troubleshooting.html'),/Export failed at 0%/);
 assert.match(read('dist-public/video-performance.html'),/December 31: shared preview and export calibration/);
 for(const [f,mode] of [['index.html','image'],['video.html','video'],['metadata.html','metadata']]){const h=read('dist-public/'+f);assert.match(h,new RegExp('data-mode="'+mode+'"'));assert.match(h,/class="hero-grid"|class="container hero-grid"/);assert.match(h,/demo-canvas/);assert.match(h,/Illustrative sample only/);assert.doesNotMatch(h,/AVG ΔE|local-preview-input/);}
 assert.match(read('dist-public/src/public-redesign.js'),/getContext\('webgl'/);assert.match(read('dist-public/src/public-ads.js'),/location.hostname==='gemini-veo-watermark-remover.pages.dev'/);
});
