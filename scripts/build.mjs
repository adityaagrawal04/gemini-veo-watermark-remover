// Build exact static runtime files. A different domain requires a deliberate SEO migration.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dist=path.join(root,'dist'),base='https://adityaagrawal04.github.io/gemini-veo-watermark-remover/';
const requested=process.argv[2];if(requested&&new URL(requested.endsWith('/')?requested:requested+'/').href!==base)throw Error('New domain requires explicit canonical, link, structured-data and sitemap migration.');
fs.rmSync(dist,{recursive:true,force:true});fs.mkdirSync(dist);
for(const dir of ['assets','src','vendor'])fs.cpSync(path.join(root,dir),path.join(dist,dir),{recursive:true});
for(const entry of fs.readdirSync(root,{withFileTypes:true})){
 if(!entry.isFile()||!(/\.(?:html|css|ico|png)$/.test(entry.name)||['.nojekyll','robots.txt','sitemap.xml','ads.txt','LICENSE','LICENSE-MIT-LEGACY.md','THIRD-PARTY-NOTICES.md','SECURITY-DEPLOYMENT.md'].includes(entry.name)))continue;
 if(!requested&&/^google[0-9a-z]+\.html$/i.test(entry.name))continue;
 fs.copyFileSync(path.join(root,entry.name),path.join(dist,entry.name));
}
if(requested){
 const r=spawnSync(process.execPath,[path.join(root,'scripts','seo.mjs'),base],{cwd:dist,stdio:'inherit'});if(r.status!==0)process.exit(r.status||1);
}else{
 for(const f of fs.readdirSync(dist).filter(n=>n.endsWith('.html'))){const p=path.join(dist,f);let h=fs.readFileSync(p,'utf8');if(/<meta[^>]+name="robots"[^>]*>/i.test(h))h=h.replace(/<meta[^>]+name="robots"[^>]*>/i,'<meta name="robots" content="noindex,nofollow">');else h=h.replace('</head>','<meta name="robots" content="noindex,nofollow"></head>');fs.writeFileSync(p,h);}
 fs.writeFileSync(path.join(dist,'robots.txt'),'User-agent: *\nDisallow: /\n');
 fs.rmSync(path.join(dist,'sitemap.xml'),{force:true});
 console.log('Staging build: noindex; sitemap and ownership verification file omitted.');
}
console.log('Static output: '+dist);
