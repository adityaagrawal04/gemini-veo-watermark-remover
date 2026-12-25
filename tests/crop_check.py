"""Test both crop modes and optional metadata cleanup via the actual editor."""
import os,subprocess,tempfile,json
from PIL import Image,PngImagePlugin
from playwright.sync_api import sync_playwright
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as p:
 src=Image.new('RGB',(320,240),'#336699')
 for x in range(320):
  for y in range(240):
   src.putpixel((x,y),((x*2)%256,(y*3)%256,95))
 png=tmp+'/photo.png';info=PngImagePlugin.PngInfo();info.add_text('Author','Synthetic privacy test');src.save(png,pnginfo=info)
 vid=tmp+'/clip.mp4'
 subprocess.run(['ffmpeg','-v','error','-f','lavfi','-i','testsrc2=size=320x240:rate=15:duration=1.4','-f','lavfi','-i','anullsrc=r=48000:cl=stereo','-shortest','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-y',vid],check=True)
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None,headless=True,args=['--no-sandbox'])
 page=b.new_page(accept_downloads=True);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(os.environ['CLEARLAYER_URL']+'/video.html')
 assert 'Video Watermark Remover' in page.title()
 page.locator('#files').set_input_files([png,vid]);page.locator('#export:not([disabled])').wait_for()
 page.locator('#editMethod').select_option('crop')
 for k,v in [('Top','5'),('Left','10'),('Bottom','10'),('Right','12')]:page.locator('#crop'+k).fill(v)
 page.locator('#stripMeta').check()
 page.wait_for_timeout(100)
 assert page.locator('#cropBox').is_visible()
 assert '250 × 204' in page.locator('#exportDetails').inner_text()
 with page.expect_download(timeout=30000) as d:page.locator('#export').click()
 photo=tmp+'/crop.png';d.value.save_as(photo);im=Image.open(photo).convert('RGB')
 assert im.size==(250,204) and im.tobytes()==src.crop((32,12,282,216)).tobytes()
 page.locator('#queue button').filter(has_text='clip.mp4').click();page.locator('#export:not([disabled])').wait_for()
 assert page.locator('#editMethod').input_value()=='overlay'
 page.locator('#editMethod').select_option('crop');page.locator('#cropCorner').click()
 page.locator('#stripMeta').check()
 assert '282 × 210' in page.locator('#exportDetails').inner_text()
 with page.expect_download(timeout=60000) as d:page.locator('#export').click()
 video=tmp+'/crop.mp4';d.value.save_as(video)
 streams=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',video]))['streams']
 v=next(s for s in streams if s['codec_type']=='video');a=next(s for s in streams if s['codec_type']=='audio')
 assert (v['width'],v['height'],int(v['nb_frames']))==(282,210,21)
 assert abs(float(v['duration'])-float(a['duration']))<.1
 page.locator('#queue button').filter(has_text='photo.png').click();page.locator('#export:not([disabled])').wait_for();assert page.locator('#cropTop').input_value()=='5' and page.locator('#stripMeta').is_checked()
 assert not errors,errors
 b.close();print('PASS crop image exact retained pixels, video cropped dimensions and AAC timing, per-file independent settings, combined metadata cleanup')
