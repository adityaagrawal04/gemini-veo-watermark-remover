// Cloudflare's public discovery/advertising site is deliberately separate from the editor origin.
// Build only the reviewed public templates and an allowlist of shared, non-processing assets.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dest=path.join(root,'dist-public');
const overlay=path.join(root,'cloudflare-public');
fs.rmSync(dest,{recursive:true,force:true});fs.mkdirSync(dest);
fs.cpSync(overlay,dest,{recursive:true});
const files=['styles.css','hero.css','optical.css','cinema.css','ad-panel.css','tool-styles.css','favicon-96.png','favicon.ico','apple-touch-icon.png','LICENSE','LICENSE-MIT-LEGACY.md','THIRD-PARTY-NOTICES.md','SECURITY-DEPLOYMENT.md','.nojekyll','src/appearance.js','vendor/MEDIABUNNY-LICENSE.txt'];
for(const f of fs.readdirSync(root))if(/^google[a-z0-9]+\.html$/i.test(f))files.push(f);
for(const f of files){fs.mkdirSync(path.dirname(path.join(dest,f)),{recursive:true});fs.copyFileSync(path.join(root,f),path.join(dest,f));}
fs.cpSync(path.join(root,'assets'),path.join(dest,'assets'),{recursive:true});
// Cache-bust from actual shared CSS bytes, including subsequent design-only commits.
for(const f of fs.readdirSync(dest).filter(x=>x.endsWith('.html'))){
 const target=path.join(dest,f);let h=fs.readFileSync(target,'utf8');
 h=h.replace(/((?:\.\/|\/)?(?:tool-styles|styles|hero|optical|cinema|ad-panel|public-redesign|public-guide-redesign|workspace)\.css)(?:\?v=[\w-]+)?(?=["'])/g,(all,url)=>{
 const css=fs.readFileSync(path.join(dest,path.basename(url)));return url+'?v='+createHash('sha256').update(css).digest('hex').slice(0,12);
 });
 if(/<input\b[^>]*type\s*=\s*["']?file\b|<script\b[^>]*src\s*=\s*["'][^"']*(?:app\.js|metadata-app\.js|metadata-guide-ads\.js|ad-panel\.js)/i.test(h))throw Error('Public page contains processing or legacy advertising script: '+f);
 fs.writeFileSync(target,h);
}
console.log('Cloudflare output: '+dest+' (public advertising site, no media editor)');
