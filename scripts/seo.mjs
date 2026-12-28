// Validate the existing complete production sitemap instead of rewriting it.
import fs from 'node:fs';
const base='https://adityaagrawal04.github.io/gemini-veo-watermark-remover/';
if(process.argv[2]!==base)throw new Error('Explicit migration required for a different domain.');
const urls=[...fs.readFileSync('sitemap.xml','utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
if(urls.length!==16||new Set(urls).size!==urls.length)throw new Error('Expected 16 unique sitemap URLs.');
for(const u of urls){
 if(!u.startsWith(base))throw new Error('Wrong sitemap host: '+u);
 const name=u.slice(base.length)||'index.html',html=fs.readFileSync(name,'utf8');
 if(!html.includes('rel="canonical" href="'+u+'"')&&!html.includes('href="'+u+'" rel="canonical"'))throw Error('Canonical mismatch: '+name);
 if(/<meta[^>]+name="robots"[^>]+noindex/i.test(html))throw Error('Indexed page declares noindex: '+name);
}
console.log('Checked canonical URLs and complete sitemap ('+urls.length+' pages).');
