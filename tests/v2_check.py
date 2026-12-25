"""Full V2 browser functional test with generated, non-user fixture files."""
import os,tempfile,subprocess,json,hashlib,zipfile,pathlib
from PIL import Image,PngImagePlugin
from playwright.sync_api import sync_playwright
def probe(p):
 return json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',p]))
def packet_hash(p):
 # Extract unchanged encoded video packet bytes to verify stream data rather than just duration.
 return subprocess.check_output(['ffmpeg','-v','error','-i',p,'-map','0:v:0','-map','0:a:0','-c','copy','-f','streamhash','-hash','sha256','-']).decode()
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as p:
 img=Image.new('RGB',(320,240),(22,95,155))
 exif=Image.Exif();exif[270]='Private image description';exif[315]='Private name'
 jpg=tmp+'/photo.jpg';img.save(jpg,quality=92,exif=exif)
 png=tmp+'/photo.png';info=PngImagePlugin.PngInfo();info.add_text('Author','Private Name');img.save(png,pnginfo=info)
 webp=tmp+'/photo.webp';img.save(webp,lossless=True,exif=exif)
 vid=tmp+'/video.mp4';subprocess.run(['ffmpeg','-v','error','-f','lavfi','-i','testsrc2=size=320x240:rate=15:duration=1.4','-f','lavfi','-i','anullsrc=r=48000:cl=stereo','-shortest','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-metadata','title=Private Video Title','-metadata','artist=Private Artist','-metadata','comment=Private Comment','-metadata','creation_time=2026-02-01T10:30:00Z','-y',vid],check=True)
 assert probe(vid)['format']['tags']['title']=='Private Video Title'
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None,headless=True,args=['--no-sandbox'])
 pg=browser.new_page(accept_downloads=True,viewport={'width':1440,'height':1000});errors=[];pg.on('pageerror',lambda e:errors.append(str(e)));url=os.environ.get('CLEARLAYER_URL','http://127.0.0.1:8000')
 pg.goto(url);pg.locator('#files').set_input_files([jpg,vid,png]);pg.locator('#batch:not([disabled])').wait_for(state='visible');assert pg.locator('#queueCount').inner_text()=='2 / 2';assert pg.locator('#queue button[aria-current]').count()==2
 with pg.expect_download(timeout=60000) as d:pg.locator('#batch').click()
 zpath=tmp+'/mixed.zip';d.value.save_as(zpath)
 with zipfile.ZipFile(zpath) as z:
  assert len(z.namelist())==2 and z.testzip() is None;assert any(n.endswith('.png') for n in z.namelist()) and any(n.endswith('.mp4') for n in z.namelist());z.extractall(tmp+'/mixed')
 mixedvideo=next(pathlib.Path(tmp+'/mixed').glob('*.mp4'));assert len(probe(str(mixedvideo))['streams'])==2
 pg.screenshot(path=os.path.join(tempfile.gettempdir(),'clearlayer-v2-studio.png'),full_page=True)
 pg.goto(url+'/metadata.html');pg.locator('#metaFiles').set_input_files([jpg,vid,png]);assert pg.locator('#metaCount').inner_text()=='2 / 2 selected'
 pg.locator('#metaRun').click();pg.locator('#metaZip:not([disabled])').wait_for(state='visible')
 assert '2 / 2 file(s) ready' in pg.locator('#metaStatus').inner_text()
 with pg.expect_download(timeout=30000) as d:pg.locator('#metaZip').click()
 zpath=tmp+'/clean.zip';d.value.save_as(zpath)
 with zipfile.ZipFile(zpath) as z:assert z.testzip() is None;z.extractall(tmp+'/clean')
 outputjpg=tmp+'/clean/photo-metadata-clean.jpg';outputvid=tmp+'/clean/video-metadata-clean.mp4'
 assert not Image.open(outputjpg).getexif().get(315)
 assert Image.open(jpg).tobytes()==Image.open(outputjpg).tobytes()
 assert 'title' not in probe(outputvid)['format']['tags'] and 'artist' not in probe(outputvid)['format']['tags']
 assert packet_hash(vid)==packet_hash(outputvid)
 assert os.path.getsize(vid)==os.path.getsize(outputvid)
 pg.screenshot(path=os.path.join(tempfile.gettempdir(),'clearlayer-v2-metadata.png'),full_page=True)
 pg.locator('#metaClear').click();pg.locator('#metaFiles').set_input_files([png,webp]);pg.locator('#metaRun').click();pg.locator('#metaZip:not([disabled])').wait_for(state='visible')
 with pg.expect_download(timeout=30000) as d:pg.locator('#metaZip').click()
 d.value.save_as(tmp+'/images.zip')
 with zipfile.ZipFile(tmp+'/images.zip') as z:z.extractall(tmp+'/images')
 assert Image.open(png).tobytes()==Image.open(tmp+'/images/photo-metadata-clean.png').tobytes()
 assert 'Author' not in Image.open(tmp+'/images/photo-metadata-clean.png').info
 assert Image.open(webp).tobytes()==Image.open(tmp+'/images/photo-metadata-clean.webp').tobytes()
 assert not Image.open(tmp+'/images/photo-metadata-clean.webp').getexif().get(315)
 assert not errors,errors
 print('PASS V2: two-file cap, mixed ZIP with AAC, JPEG/PNG/WebP metadata removed with pixel equality, MP4 metadata removed with audio/video packet hashes unchanged.')
 browser.close()
