// Produce a deployable static directory without test fixtures or repository docs.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dist=path.join(root,'dist');fs.rmSync(dist,{recursive:true,force:true});fs.mkdirSync(dist);
for(const file of ['index.html','video.html','metadata.html','privacy.html','about.html','contact.html','terms-of-service.html','disclaimer.html','styles.css','robots.txt','LICENSE','THIRD-PARTY-NOTICES.md','assets','src','vendor']){
 fs.cpSync(path.join(root,file),path.join(dist,file),{recursive:true});
}
if(process.argv[2]){
 const r=spawnSync(process.execPath,[path.join(root,'scripts','seo.mjs'),process.argv[2]],{cwd:dist,stdio:'inherit'});if(r.status!==0)process.exit(r.status||1);
}else{
 for(const f of ['index.html','video.html','metadata.html','privacy.html','about.html','contact.html','terms-of-service.html','disclaimer.html']){const p=path.join(dist,f);let h=fs.readFileSync(p,'utf8');if(/<meta name="robots"[^>]+>/.test(h))h=h.replace(/<meta name="robots"[^>]+>/,'<meta name="robots" content="noindex,nofollow">');else h=h.replace('</head>','<meta name="robots" content="noindex,nofollow"></head>');fs.writeFileSync(p,h);}
 fs.writeFileSync(path.join(dist,'robots.txt'),'User-agent: *\nDisallow: /\n');
 console.log('Staging build: noindex. Supply the verified public HTTPS URL to create a production sitemap.');
}
console.log('Static output: '+dist);
