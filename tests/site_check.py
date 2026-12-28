"""Validate exact public paths, local links, staging isolation, and release assets."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlparse,unquote
import subprocess,xml.etree.ElementTree as ET
root=Path(__file__).resolve().parents[1]
base='https://adityaagrawal04.github.io/gemini-veo-watermark-remover/'
class Page(HTMLParser):
 def __init__(self):super().__init__();self.ids=[];self.links=[];self.h1=0;self.canon=[];self.meta={};self.title=False
 def handle_starttag(self,tag,attrs):
  d=dict(attrs)
  if tag=='h1':self.h1+=1
  if tag=='title':self.title=True
  if 'id' in d:self.ids.append(d['id'])
  if tag=='meta' and d.get('name'):self.meta[d['name']]=d.get('content','')
  if tag=='link' and d.get('rel')=='canonical':self.canon.append(d['href'])
  for k in ('src','href'):
   if k in d:self.links.append(d[k])
def parse(path):p=Page();p.feed(path.read_text(encoding='utf-8'));return p
urls=[e.text for e in ET.parse(root/'sitemap.xml').findall('.//{http://www.sitemaps.org/schemas/sitemap/0.9}loc')]
assert len(urls)==16 and len(set(urls))==16
pages=[u[len(base):] or 'index.html' for u in urls]
def check(path,canonical=None,staging=False):
 p=parse(path);assert p.h1==1,(path,p.h1);assert p.title and p.meta.get('description'),path;assert len(p.ids)==len(set(p.ids)),path
 if canonical:assert p.canon==[canonical],(path,p.canon)
 if staging:assert 'noindex' in p.meta.get('robots',''),path
 for link in p.links:
  q=urlparse(link)
  if q.scheme or q.netloc:continue
  target=(path.parent/unquote(q.path)).resolve() if q.path else path
  assert target.exists(),(path,link)
  if q.fragment and target.is_dir() and (target/'index.html').exists():target=target/'index.html'
  if q.fragment and target.is_file() and target.suffix=='.html':
   if target.name in ('index.html','video.html') and q.fragment in ('image','video'):continue
   assert q.fragment in parse(target).ids,(path,link)
for f,u in zip(pages,urls):check(root/f,u)
def build(*args):subprocess.run(['node','scripts/build.mjs',*args],cwd=root,check=True)
build(base)
for f,u in zip(pages,urls):check(root/'dist'/f,u);assert (root/'dist'/f).read_bytes()==(root/f).read_bytes()
for file in ['metadata-editor.html','ad-panel.html','favicon.ico','favicon-96.png','apple-touch-icon.png','LICENSE-MIT-LEGACY.md','SECURITY-DEPLOYMENT.md','googlec91953bbb5a0c4a7.html']:
 assert (root/'dist'/file).exists(),file
assert not (root/'dist'/'tests').exists() and not (root/'dist'/'README.md').exists()
build()
for f in pages:check(root/'dist'/f,staging=True)
assert 'Disallow: /' in (root/'dist'/'robots.txt').read_text()
assert not (root/'dist'/'sitemap.xml').exists() and not (root/'dist'/'googlec91953bbb5a0c4a7.html').exists()
print('PASS: 16 canonical public pages, local links, exact production build and staging isolation.')
