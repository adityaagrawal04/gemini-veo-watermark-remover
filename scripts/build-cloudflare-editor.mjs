import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),out=path.join(root,process.argv.includes('--single-site')?'dist-single-editor':'dist-editor');
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out);
for(const dir of ['assets','vendor'])fs.cpSync(path.join(root,dir),path.join(out,dir),{recursive:true});
fs.mkdirSync(path.join(out,'src'));
const excluded=new Set(['ad-panel.js','ads-config.js','metadata-guide-ads.js','sponsor.js',...(process.argv.includes('--single-site')?['embed-bridge.js']:[])]);
for(const f of fs.readdirSync(path.join(root,'src')))if(f.endsWith('.js')&&!excluded.has(f))fs.copyFileSync(path.join(root,'src',f),path.join(out,'src',f));
fs.writeFileSync(path.join(out,'src/sponsor.js'),'// No advertising or sponsor integration on the workspace origin.\nexport function initSponsor(){}\nexport function maybeOfferSponsor(){}\n');
for(const f of fs.readdirSync(root)){
 if(!(/\.(?:html|css|ico|png)$/.test(f)||['.nojekyll','LICENSE','LICENSE-MIT-LEGACY.md','THIRD-PARTY-NOTICES.md','SECURITY-DEPLOYMENT.md'].includes(f)))continue;
 if(/^google[a-z0-9]+\.html$/i.test(f)||f==='ad-panel.html')continue;
 if(!f.endsWith('.html')){fs.copyFileSync(path.join(root,f),path.join(out,f));continue}
 let h=fs.readFileSync(path.join(root,f),'utf8');
 h=h.replace(/<meta[^>]*name="(?:monetag|clearlayer-ad-zone)"[^>]*>/gi,'').replace(/<meta[^>]*name="robots"[^>]*>/gi,'<meta name="robots" content="noindex,nofollow">');
 h=h.replace(/<(aside|section)\b[^>]*id="advertising-choices"[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<button\b[^>]*id="cl-ads-reset"[^>]*>[\s\S]*?<\/button>/gi,'').replace(/<script\b[^>]*src="[^"]*(?:metadata-guide-ads|ad-panel)\.js[^"]*"[^>]*>\s*<\/script>/gi,'');
 h=h.replace(/https:\/\/github\.com\/adityaagrawal04/g,'https://github.com/mradityaagrawal');
 // No third-party network scripts, frames or connections. Browser editor does not require ads.
 h=h.replace(/<meta[^>]*http-equiv="Content-Security-Policy"[^>]*>/i,'<meta http-equiv="Content-Security-Policy" content="default-src \'self\'; script-src \'self\'; style-src \'self\' \'unsafe-inline\'; img-src \'self\' blob: data:; media-src \'self\' blob:; connect-src \'self\' https://api.github.com; frame-src \'none\'; object-src \'none\'; base-uri \'self\'; form-action \'none\'">');
 if(!process.argv.includes('--single-site'))h=h.replace('</body>','<script type="module" src="./src/embed-bridge.js?v=1"></script></body>');
 if(!/<meta[^>]*name="robots"/i.test(h))h=h.replace('</head>','<meta name="robots" content="noindex,nofollow"></head>');
 if(['index.html','video.html'].includes(f)){
  const preview=f==='video.html'?'neon-tokyo.webp':'alpine-dusk.webp';
  h=h.replace('<div class="utility-steps ref-steps"',`<figure class="private-demo-stage" aria-label="Illustrative editor scene"><img src="./assets/${preview}" alt="Illustrative ${f==='video.html'?'city at night':'alpine landscape'}" width="1200" height="675"><figcaption><strong>Private workspace</strong><span>Choose a file or try the built-in sample. Nothing is uploaded.</span></figcaption></figure><div class="utility-steps ref-steps"`);
 }
 if(['index.html','video.html','metadata-editor.html','metadata.html'].includes(f))h=h.replace('</head>','<link rel="stylesheet" href="./editor-redesign.css?v=1"></head>');
 h=h.replace(/((?:\.\/|\/)?(?:tool-styles|styles|hero|optical|cinema|ad-panel|editor-redesign)\.css)(?:\?v=[\w-]+)?(?=["'])/g,(_,url)=>url+'?v='+createHash('sha256').update(fs.readFileSync(path.join(root,path.basename(url)))).digest('hex').slice(0,12));
 if(/<script[^>]*src="[^"]*(?:nap5k|metadata-guide-ads|ad-panel|public-ads)\.js/i.test(h))throw Error('Legacy ad script on editor '+f);
 fs.writeFileSync(path.join(out,f),h);
}
fs.writeFileSync(path.join(out,'robots.txt'),'User-agent: *\nDisallow: /\n');
fs.writeFileSync(path.join(out,'_headers'),`/*\n  X-Robots-Tag: noindex, nofollow\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()\n  Content-Security-Policy: frame-ancestors https://gemini-veo-watermark-remover.pages.dev\n  Cache-Control: no-cache\n/assets/*\n  Cache-Control: public, max-age=86400\n/src/*\n  Cache-Control: public, max-age=600\n/vendor/*\n  Cache-Control: public, max-age=86400\n/*.css\n  Cache-Control: public, max-age=600\n`);
console.log('Private workspace: '+out);
