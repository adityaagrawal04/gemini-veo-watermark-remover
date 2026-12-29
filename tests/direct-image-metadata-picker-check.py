"""Native picker, image export and metadata cleanup on desktop/mobile viewports."""
import os,tempfile,struct
from pathlib import Path
from PIL import Image,PngImagePlugin
from playwright.sync_api import sync_playwright
BASE=os.getenv('DIRECT_PICKER_BASE','http://127.0.0.1:8000')
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as p:
 src=Path(tmp)/'picker-test.png'
 meta=PngImagePlugin.PngInfo();meta.add_text('Comment','Synthetic metadata regression fixture')
 Image.new('RGB',(320,240),(80,120,150)).save(src,pnginfo=meta)
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),headless=True,args=['--no-sandbox'])
 for viewport in [{'width':1440,'height':900},{'width':390,'height':844}]:
  for mode,path,label in [('image','/','CHOOSE IMAGE'),('metadata','/metadata','CHOOSE FILES')]:
   page=browser.new_page(viewport=viewport,accept_downloads=True,has_touch=viewport['width']<500,is_mobile=viewport['width']<500)
   errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   url=BASE+path+'?ads=off';page.goto(url,wait_until='domcontentloaded')
   page.get_by_text(label,exact=True).wait_for(timeout=30000)
   trigger=page.locator('#primary-launch-btn')
   assert page.locator('input[type=file]').count()==0
   frame=page.frame_locator('#direct-'+mode+'-frame')
   with page.expect_file_chooser(timeout=15000) as fc:trigger.click()
   assert fc.value.is_multiple()
   fc.value.set_files(str(src))
   assert page.url==url,page.url
   assert page.locator('#direct-'+mode+'-panel').evaluate("(e)=>e.classList.contains('is-open')")
   if mode=='image':
    frame.locator('#export:not([disabled])').wait_for(state='visible',timeout=25000)
    assert frame.locator('#workspaceFile').inner_text()==src.name
    assert frame.locator('#files').get_attribute('accept').startswith('image/')
    with page.expect_download(timeout=30000) as dl:frame.locator('#export').click()
   else:
    frame.locator('#metaRun:not([disabled])').wait_for(state='visible',timeout=25000)
    assert src.name in frame.locator('#metaQueue').inner_text()
    frame.locator('#metaRun').click()
    btn=frame.locator('#metaResults').get_by_role('button',name='Download',exact=True)
    btn.wait_for(timeout=25000)
    with page.expect_download(timeout=30000) as dl:btn.click()
   output=Path(tmp)/(mode+str(viewport['width'])+'.png');dl.value.save_as(output)
   with Image.open(output) as im:
    assert im.size==(320,240)
    if mode=='metadata':assert 'Comment' not in im.info
   assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
   assert not errors,errors
   print('PASS',mode,viewport,'native picker, same URL, output dimensions, no page errors',flush=True)
   page.close()
 browser.close()
