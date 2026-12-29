"""Regression: the homepage native chooser and main export must process both images.
Check same-name files, actual synthetic overlay correction, separate retrieval,
per-file settings + ZIP, on desktop and phone sizes."""
import io,os,time,zipfile
from pathlib import Path
from tempfile import TemporaryDirectory
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
BASE=os.getenv('DIRECT_PICKER_BASE','http://127.0.0.1:8000')
root=Path(__file__).resolve().parents[1]
mask=Image.open(root/'assets/sparkle-48.png').convert('RGB')
mask=ImageChops.lighter(ImageChops.lighter(*mask.split()[:2]),mask.split()[2]).point(lambda x:min(x,250))
def fixture(path,size,color):
 image=Image.new('RGB',size,color)
 image.paste((255,255,255),(size[0]-80,size[1]-80,size[0]-32,size[1]-32),mask)
 image.save(path)
def verify(data,size,color,corrected=True):
 im=Image.open(io.BytesIO(data)).convert('RGB')
 assert im.size==size,(im.size,size)
 assert im.getpixel((10,10))==color,(im.getpixel((10,10)),color)
 if corrected:
  crop=im.crop((size[0]-80,size[1]-80,size[0]-32,size[1]-32))
  err=sum(ImageStat.Stat(ImageChops.difference(crop,Image.new('RGB',(48,48),color))).mean)/3
  assert err<8,('synthetic marker remains',err)
with TemporaryDirectory() as tmp,sync_playwright() as p:
 tmp=Path(tmp);(tmp/'a').mkdir();(tmp/'b').mkdir()
 paths=[tmp/'a'/'picture.png',tmp/'b'/'picture.png']
 sizes=[(768,768),(960,768)];colors=[(170,32,24),(21,50,170)]
 for file,size,color in zip(paths,sizes,colors):fixture(file,size,color)
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),headless=True,args=['--no-sandbox'])
 for viewport in [{'width':1440,'height':900},{'width':390,'height':844}]:
  page=browser.new_page(viewport=viewport,accept_downloads=True,has_touch=viewport['width']<500,is_mobile=viewport['width']<500)
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(BASE+'/?ads=off',wait_until='domcontentloaded')
  page.get_by_text('CHOOSE IMAGE',exact=True).wait_for(timeout=30000)
  with page.expect_file_chooser(timeout=15000) as f:page.locator('#primary-launch-btn').click()
  f.value.set_files([str(f) for f in paths])
  frame=page.frame_locator('#direct-image-frame')
  btn=frame.locator('#export:not([disabled])');btn.wait_for(timeout=30000)
  assert frame.locator('#queueCount').inner_text()=='2 / 2'
  assert btn.inner_text()=='Download 2 images',btn.inner_text()
  assert page.url==BASE+'/?ads=off'
  # Do not select the second image: the main button must prepare it anyway.
  got=[];page.on('download',lambda d:got.append(d))
  btn.click()
  frame.locator('#progressWrap[data-state=complete]').wait_for(timeout=45000)
  page.wait_for_timeout(1200)
  assert frame.locator('#batchResults button').count()==2
  expected=['picture-cleaned.png','2-picture-cleaned.png']
  for i,name in enumerate(expected):
   # Chromium may block extra automatic downloads; require correct individually accessible outputs.
   matching=[d for d in got if d.suggested_filename==name]
   if not matching:
    with page.expect_download(timeout=15000) as dl:frame.locator('#batchResults').get_by_role('button',name='Download '+name,exact=True).click()
    matching=[dl.value]
   dest=tmp/(str(viewport['width'])+'-'+name);matching[0].save_as(dest)
   verify(dest.read_bytes(),sizes[i],colors[i])
  print('PASS',viewport,'individual batch exports; distinct names, dimensions, pixels, corrected synthetic overlays; automatic:',[d.suggested_filename for d in got],flush=True)
  # Selecting the second and altering its crop must invalidate only its cached result.
  frame.locator('#queue .queue-row > button').first.wait_for(timeout=5000)
  frame.locator('#queue .queue-row').nth(1).locator('button').first.click()
  btn.wait_for(timeout=30000)
  if not frame.locator('#advancedSettings').evaluate('(el)=>el.open'):
   frame.locator('#advancedSettings summary').click()
  assert frame.locator('#advancedSettings').evaluate('(el)=>el.open'), 'Advanced settings did not open'
  frame.locator('#editMethod').select_option('crop')
  frame.locator('#cropRight').fill('10')
  assert frame.locator('#batchResults button').count()==1
  with page.expect_download(timeout=45000) as z:frame.locator('#batch').click()
  zp=tmp/(str(viewport['width'])+'-batch.zip');z.value.save_as(zp)
  with zipfile.ZipFile(zp) as archive:
   assert archive.testzip() is None
   assert archive.namelist()==expected
   verify(archive.read(expected[0]),sizes[0],colors[0])
   verify(archive.read(expected[1]),(864,768),colors[1],False)
  assert not errors,errors
  print('PASS',viewport,'ZIP two distinct images; second settings applied; first unchanged',flush=True)
  page.close()
 browser.close()
