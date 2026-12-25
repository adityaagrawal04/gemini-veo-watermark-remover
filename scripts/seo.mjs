import fs from 'node:fs';
const raw=process.argv[2];if(!raw)throw new Error('Provide the production HTTPS base URL.');
const url=new URL(raw);if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)throw new Error('Use a clean HTTPS URL.');
if(!url.pathname.endsWith('/'))url.pathname+='/';
const escape=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
for(const page of ['index.html','video.html','metadata.html','privacy.html','about.html','contact.html','terms-of-service.html','disclaimer.html']){
 const path=page==='index.html'?'':page;const canonical=escape(new URL(path,url).href);const input=fs.readFileSync(page,'utf8').replace(/\n?<!-- canonical:begin -->[\s\S]*?<!-- canonical:end -->/g,'');fs.writeFileSync(page,input.replace('</head>',`\n<!-- canonical:begin --><link rel="canonical" href="${canonical}"><meta property="og:url" content="${canonical}"><meta property="og:image" content="${escape(new URL("assets/social-preview.jpg",url).href)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:image" content="${escape(new URL("assets/social-preview.jpg",url).href)}"><!-- canonical:end -->\n</head>`));}
const locs=['','video.html','metadata.html','privacy.html','about.html','contact.html','terms-of-service.html','disclaimer.html'].map(p=>'<url><loc>'+escape(new URL(p,url).href)+'</loc></url>').join('');
fs.writeFileSync('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+locs+'</urlset>\n');
fs.writeFileSync('robots.txt','User-agent: *\nAllow: /\nDisallow: /tests/\nSitemap: '+new URL('sitemap.xml',url).href+'\n');
