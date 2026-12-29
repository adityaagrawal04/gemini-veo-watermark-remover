"""Regression: native file picker opens from the public /video route, no navigation."""
import os, tempfile, subprocess, json
from playwright.sync_api import sync_playwright
URL=os.getenv("DIRECT_VIDEO_URL","http://127.0.0.1:8000/video.html?ads=off")
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p:
 src=tmp+'/picker-test.mp4'
 subprocess.run(['ffmpeg','-v','error','-f','lavfi','-i','testsrc2=size=320x240:rate=15:duration=1.4','-f','lavfi','-i','anullsrc=r=48000:cl=stereo','-shortest','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-y',src],check=True)
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),headless=True,args=['--no-sandbox'])
 for viewport in [{'width':1440,'height':900},{'width':390,'height':844}]:
  page=browser.new_page(viewport=viewport,accept_downloads=True,has_touch=viewport['width']<500,is_mobile=viewport['width']<500)
  errors=[]; page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(URL,wait_until='domcontentloaded')
  page.get_by_text('CHOOSE VIDEO',exact=True).first.wait_for(timeout=30000)
  trigger=page.locator('#primary-launch-btn'); assert trigger.inner_text().strip().startswith('CHOOSE VIDEO')
  assert page.locator('input[type=file]').count()==0
  frame=page.frame_locator('#direct-video-frame')
  with page.expect_file_chooser(timeout=15000) as f:
   trigger.click()
  f.value.set_files(src)
  frame.locator('#export:not([disabled])').wait_for(state='visible',timeout=25000)
  assert '/video' in page.url and '/editor/' not in page.url, page.url
  assert page.locator('#direct-video-panel').evaluate("(e)=>e.classList.contains('is-open')")
  assert frame.locator('#workspaceFile').inner_text()=='picker-test.mp4'
  assert frame.locator('#files').get_attribute('accept').startswith('video/')
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
  with page.expect_download(timeout=45000) as dl: frame.locator('#export').click()
  path=tmp+'/result-'+str(viewport['width'])+'.mp4';dl.value.save_as(path)
  streams=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',path]))['streams']
  v=next(s for s in streams if s['codec_type']=='video');a=next(s for s in streams if s['codec_type']=='audio')
  assert (v['width'],v['height'],int(v['nb_frames']))==(320,240,21)
  assert a['codec_name']=='aac'
  print('PASS',viewport,'one-click chooser; no redirect; video export, errors:',errors)
  page.screenshot(path='/tmp/direct-video-'+str(viewport['width'])+'.png',full_page=False)
  page.close()
 browser.close()
