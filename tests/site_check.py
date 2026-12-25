"""Validate page structure, links, SEO staging / production generation and deployment contents."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlparse,unquote
import subprocess,xml.etree.ElementTree as ET
root=Path(__file__).resolve().parents[1]
pages=("index.html","video.html","metadata.html","privacy.html")
class Page(HTMLParser):
 def __init__(self):super().__init__();self.ids=[];self.links=[];self.h1=0;self.canon=[];self.meta={};self.title=False
 def handle_starttag(self,tag,attrs):
  d=dict(attrs)
  if tag=="h1":self.h1+=1
  if tag=="title":self.title=True
  if "id" in d:self.ids.append(d["id"])
  if tag=="meta" and d.get("name"):self.meta[d["name"]]=d.get("content","")
  if tag=="link" and d.get("rel")=="canonical":self.canon.append(d["href"])
  for k in ("src","href"):
   if k in d:self.links.append(d[k])
def check(path,production=False):
 parser=Page();parser.feed(path.read_text(encoding="utf-8"));assert parser.h1==1,(path,parser.h1);assert parser.title and parser.meta.get("description");assert len(parser.ids)==len(set(parser.ids))
 for link in parser.links:
  q=urlparse(link)
  if q.scheme or q.netloc:continue
  if not q.path:assert not q.fragment or q.fragment in parser.ids,(path,link)
  else:
   target=(path.parent/unquote(q.path)).resolve()
   assert target.exists(),(path,link)
   if q.fragment and target.is_file() and target.suffix==".html":
    p=Page();p.feed(target.read_text(encoding="utf-8"));assert q.fragment in p.ids,(path,link)
 if production:assert len(parser.canon)==1 and parser.canon[0].startswith("https://example.test/clearlayer/")
 return parser
for f in pages:check(root/f)
def build(*args):subprocess.run(["node","scripts/build.mjs",*args],cwd=root,check=True)
build("https://example.test/clearlayer")
for f in pages:check(root/"dist"/f,True)
sitemap=ET.parse(root/"dist"/"sitemap.xml");urls=[e.text for e in sitemap.findall(".//{http://www.sitemaps.org/schemas/sitemap/0.9}loc")]
assert urls==["https://example.test/clearlayer/","https://example.test/clearlayer/video.html","https://example.test/clearlayer/metadata.html","https://example.test/clearlayer/privacy.html"]
assert not (root/"dist"/"tests").exists() and not (root/"dist"/"README.md").exists()
build()
for f in pages:assert "noindex" in check(root/"dist"/f).meta.get("robots","")
assert "Disallow: /" in (root/"dist"/"robots.txt").read_text()
print("PASS HTML, links, unique IDs, canonical, sitemap, staging noindex, static-only output.")
