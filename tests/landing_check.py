"""Consumer landing page, real chooser, public support pages, and mobile layout."""
import os,tempfile
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
base=os.environ['CLEARLAYER_URL']
with sync_playwright() as p,tempfile.TemporaryDirectory() as d:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None,headless=True,args=['--no-sandbox'])
 page=b.new_page(viewport={'width':1440,'height':1000});page.goto(base)
 assert not page.locator('.controls').is_visible()
 assert page.locator('#emptyUpload').is_visible()
 assert page.locator('.proof-photos img').count()==2
 fixture=Path(d)/'synthetic.png';Image.new('RGB',(320,240),'#354678').save(fixture)
 with page.expect_file_chooser() as chooser:page.locator('#emptyUpload').click()
 chooser.value.set_files(fixture)
 page.locator('#export:not([disabled])').wait_for()
 assert page.locator('.controls').is_visible()
 assert page.locator('.file-tile img').count()==1 and '320 × 240' in page.locator('.file-details small').inner_text()
 page.locator('#clear').click();assert not page.locator('.controls').is_visible()
 assert page.locator('#emptyUpload').is_visible()
 expected={'About Us':'/about.html','Contact':'/contact.html','Privacy Policy':'/privacy.html','Terms of Service':'/terms-of-service.html','Disclaimer & DMCA':'/disclaimer.html'}
 for label,route in expected.items():
  page.goto(base);page.locator('.site-footer').get_by_role('link',name=label,exact=True).click()
  assert page.url.endswith(route) and page.locator('h1').is_visible()
  assert page.locator('.site-footer').get_by_role('link',name='GitHub →',exact=True).is_visible()
 pages=['/','/video.html','/metadata.html','/about.html','/contact.html','/privacy.html','/terms-of-service.html','/disclaimer.html']
 mobile=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
 for route in pages:
  mobile.goto(base+route);assert mobile.evaluate('document.documentElement.scrollWidth<=innerWidth+2'),route
 b.close();print('PASS landing chooser, collapsible editor, five footer routes, real sample images and mobile pages')
