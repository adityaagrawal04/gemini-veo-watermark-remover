// One Cloudflare deployment: strictly separated first-party editor documents and opaque ad slots.
// Public landing templates stay independent of media-processing code.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dest=path.join(root,'dist-public');
const overlay=path.join(root,'cloudflare-public');
fs.rmSync(dest,{recursive:true,force:true});fs.mkdirSync(dest);
fs.cpSync(overlay,dest,{recursive:true});
fs.renameSync(path.join(dest,'clearlayer-video-performance.html'),path.join(dest,'video-performance.html'));
const files=['styles.css','hero.css','optical.css','cinema.css','ad-panel.css','tool-styles.css','favicon-96.png','favicon.ico','apple-touch-icon.png','LICENSE','LICENSE-MIT-LEGACY.md','THIRD-PARTY-NOTICES.md','SECURITY-DEPLOYMENT.md','.nojekyll','src/appearance.js','vendor/MEDIABUNNY-LICENSE.txt'];
for(const f of fs.readdirSync(root))if(/^google[a-z0-9]+\.html$/i.test(f))files.push(f);
for(const f of files){fs.mkdirSync(path.dirname(path.join(dest,f)),{recursive:true});fs.copyFileSync(path.join(root,f),path.join(dest,f));}
fs.cpSync(path.join(root,'assets'),path.join(dest,'assets'),{recursive:true});
// The article and policy pages originally blocked rendering on five/six CSS files.
// Keep their cascade order and emit a single reusable, content-fingerprinted bundle.
const guideStack=['styles.css','optical.css','cinema.css','ad-panel.css','public-redesign.css','public-guide-redesign.css'];
const guideCss=guideStack.map(f=>fs.readFileSync(path.join(dest,f),'utf8')).join('\n');
fs.writeFileSync(path.join(dest,'guide-styles.css'),guideCss);
const guideCssHash=createHash('sha256').update(guideCss).digest('hex').slice(0,12);

// Cache-bust from actual shared CSS bytes, including subsequent design-only commits.
for(const f of fs.readdirSync(dest).filter(x=>x.endsWith('.html'))){
 const target=path.join(dest,f);let h=fs.readFileSync(target,'utf8');
 if(h.includes('public-guide-redesign.css')){
   let first=true;
   h=h.replace(/<link rel="stylesheet" href="\.\/(?:styles|optical|cinema|ad-panel|public-redesign|public-guide-redesign)\.css(?:\?v=[\w-]+)?">/g,()=>{if(!first)return '';first=false;return '<link rel="stylesheet" href="./guide-styles.css?v='+guideCssHash+'">';});
 }

 if(!['ad-slot.html','workspace.html'].includes(f)){
   h=h.replace(/<meta[^>]*http-equiv="Content-Security-Policy"[^>]*>/i,`<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' https://www.googletagmanager.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://www.google-analytics.com https://www.googletagmanager.com; media-src 'self' blob:; font-src 'self' data:; connect-src 'self' https://api.country.is https://www.google-analytics.com https://region1.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com; frame-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'">`);
   if(!/^google[a-z0-9]+\.html$/i.test(f)&&!h.includes('./src/ga4.js')){
     const gaHash=createHash('sha256').update(fs.readFileSync(path.join(dest,'src/ga4.js'))).digest('hex').slice(0,12);
     h=h.replace('</head>',`<script src="./src/ga4.js?v=${gaHash}" defer></script>\n</head>`);
   }
 }
 h=h.replaceAll('/workspace?tool=image','/editor/#image').replaceAll('/workspace?tool=video','/editor/#video').replaceAll('/workspace?tool=metadata','/editor/metadata-editor.html#file-desk');
 if(f==='privacy.html'){
  h=h.replace('the media editors open within this website in an isolated browser frame on a dedicated processing origin.','all media editors are served on this same website in ad-free processing documents.')
    .replace('A separate, restricted browser origin isolates the actual file-processing document.','Advertising scripts run exclusively in an opaque, sandboxed iframe on the information pages, not in the editing document.')
    .replace('The public advertising page and private workspace use different web origins.','The advertising frame is assigned an opaque origin by the browser; it cannot read the website or editor documents.');
 }

 h=h.replace(/((?:\.\/|\/)?(?:guide-styles|tool-styles|styles|hero|optical|cinema|ad-panel|public-redesign|public-guide-redesign|workspace)\.css)(?:\?v=[\w-]+)?(?=["'])/g,(all,url)=>{
 const css=fs.readFileSync(path.join(dest,path.basename(url)));return url+'?v='+createHash('sha256').update(css).digest('hex').slice(0,12);
 });
 // Fingerprint ad orchestration code to replace cached placement scripts on release.
 h=h.replace(/(\.\/src\/(?:public-ads|ad-slot)\.js)(?:\?v=[\w-]+)?(?=["'])/g,(_,url)=>url+'?v='+createHash('sha256').update(fs.readFileSync(path.join(dest,url))).digest('hex').slice(0,12));
 if(/<input\b[^>]*type\s*=\s*["']?file\b|<script\b[^>]*src\s*=\s*["'][^"']*(?:app\.js|metadata-app\.js|metadata-guide-ads\.js|ad-panel\.js)/i.test(h))throw Error('Public page contains processing or legacy advertising script: '+f);
 fs.writeFileSync(target,h);
}
// Reuse the tested local-processing build, without its separate-host bridge, headers or robots.
const run=spawnSync(process.execPath,['scripts/build-cloudflare-editor.mjs','--single-site'],{cwd:root,encoding:'utf8'});
if(run.status!==0)throw Error(run.stderr||'Editor build failed');
const ed=path.join(root,'dist-single-editor'),editor=path.join(dest,'editor');
fs.mkdirSync(editor,{recursive:true});
for(const item of ['assets','vendor','src','index.html','video.html','metadata-editor.html','tool-styles.css','styles.css','hero.css','optical.css','cinema.css','editor-redesign.css','favicon-96.png','favicon.ico','apple-touch-icon.png','LICENSE','LICENSE-MIT-LEGACY.md','THIRD-PARTY-NOTICES.md']){
 fs.cpSync(path.join(ed,item),path.join(editor,item),{recursive:true});
}
// A release-specific PATH (not just a query parameter) pins every editor
// module and relative dependency to one build. This prevents stale cached
// transitive imports from mixing incompatible exports across deployments.
const releaseHasher=createHash('sha256');
function hashTree(dir,prefix=''){
 for(const entry of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
  const name=prefix+entry.name,full=path.join(dir,entry.name);
  if(entry.isDirectory())hashTree(full,name+'/');
  else{releaseHasher.update(name+'\0');releaseHasher.update(fs.readFileSync(full));releaseHasher.update('\0');}
 }
}
for(const dir of ['src','vendor','assets'])hashTree(path.join(editor,dir),dir+'/');
const release=releaseHasher.digest('hex').slice(0,16),releaseDir=path.join(editor,'releases',release);
fs.mkdirSync(releaseDir,{recursive:true});
for(const dir of ['src','vendor','assets'])fs.cpSync(path.join(editor,dir),path.join(releaseDir,dir),{recursive:true});
const info=['about','contact','privacy','terms-of-service','disclaimer','guides','mobile-watermark-remover-guide','batch-media-editing-guide','clearlayer-video-performance','compare-local-watermark-metadata-removers','gemini-nano-banana-watermark-guide','google-flow-veo-video-guide','image-format-guide','remove-photo-location-metadata','video-export-troubleshooting'];
for(const name of ['index.html','video.html','metadata-editor.html']){
 const f=path.join(editor,name);let h=fs.readFileSync(f,'utf8');
 h=h.replace(/href="\.\/metadata\.html(?:#file-desk)?"/g,'href="./metadata-editor.html#file-desk"');
 h=h.replace(/href="\.\/"(?=[^>]*(?:aria-label="Gemini Veo Watermark Remover home"|class="brand"))/g,'href="/"');
 for(const guide of info)h=h.replaceAll('href="./'+guide+'.html"','href="/'+(guide==='clearlayer-video-performance'?'video-performance':guide)+'"');
 h=h.replaceAll('href="https://gemini-veo-watermark-remover.pages.dev/"','href="/"').replaceAll('/clearlayer-video-performance.html','/video-performance').replaceAll('/clearlayer-video-performance','/video-performance');
 h=h.replace(/src="\.\/src\/([^"?#]+\.js)(?:\?v=[\w-]+)?"/g,(_,name)=>'src="./releases/'+release+'/src/'+name+'"');

 if(/<script[^>]*src="[^"]*(?:public-ads|nap5k|quge5|ad-panel|metadata-guide-ads)\.?(?:js)?|name="monetag"/i.test(h))throw Error('Ad script on editor '+name);
 fs.writeFileSync(f,h);
}
let headers=fs.readFileSync(path.join(dest,'_headers'),'utf8');
for(const page of fs.readdirSync(dest).filter(f=>f.endsWith('.html')&&!['ad-slot.html','workspace.html'].includes(f))){
 const routes=page==='index.html'?['/','/index.html']:['/'+page,'/'+page.slice(0,-5)];
 for(const route of routes)headers+='\n'+route+'\n  X-Frame-Options: DENY\n  Content-Security-Policy: frame-ancestors \'none\'\n';
}
// A dedicated same-origin workbench may be framed only by this site. Keep all
// /editor/* documents unframeable and leave opaque ad-slot restrictions intact.
const workbench=path.join(dest,'workbench');fs.mkdirSync(workbench,{recursive:true});
for(const [mode,source] of [['image','index.html'],['video','video.html'],['metadata','metadata-editor.html']]){
 let embedded=fs.readFileSync(path.join(editor,source),'utf8');
 embedded=embedded.replace(/(href|src)="\.\//g,'$1="/editor/')
  .replace(/<body class="([^"]*)"/,'<body class="$1 embedded-video"')
  .replace('</head>','<link rel="stylesheet" href="/editor/embedded-video.css?v=2"></head>');
 fs.writeFileSync(path.join(workbench,mode+'.html'),embedded);
}
fs.copyFileSync(path.join(root,'embedded-video.css'),path.join(editor,'embedded-video.css'));
headers+="\n/workbench/*\n  X-Robots-Tag: noindex, nofollow\n  X-Frame-Options: SAMEORIGIN\n  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; connect-src 'self' https://api.github.com; frame-src 'none'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'self'\n";
// Pin the workbench URL so an old HTML response cannot load an old entrypoint.
for(const [page,mode] of [['index.html','image'],['video.html','video'],['metadata.html','metadata']]){
 const f=path.join(dest,page);let h=fs.readFileSync(f,'utf8');
 h=h.replace('src="/workbench/'+mode+'.html"','src="/workbench/'+mode+'.html?release='+release+'"');
 fs.writeFileSync(f,h);
}
headers+="\n/editor/releases/*\n  Cache-Control: public, max-age=31536000, immutable\n";
fs.writeFileSync(path.join(dest,'_headers'),headers);
console.log('Cloudflare output: '+dest+' (one project; public pages, isolated ad slots and first-party local editor)');
