"""Test shifting visible test overlays and a genuinely unmarked scene through the UI."""
import io,os,pathlib,subprocess,tempfile
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as p:
    d=pathlib.Path(tmp);w,h=720,1280
    bg=(35,45,65);sections=[(590,1110,48),(575,1180,50),None]
    mask=Image.open(root/'assets/sparkle-96.png').convert('L')
    for i in range(30):
        img=Image.new('RGB',(w,h),bg);box=sections[i//10]
        if box:
            x,y,s=box
            a=mask.resize((s,s),Image.Resampling.LANCZOS).point(lambda v:round(v*.6))
            img.paste((255,255,255),(x,y,x+s,y+s),a)
        img.save(d/f'{i:03d}.png')
    src=d/'moving.mp4';out=d/'processed.mp4'
    subprocess.run(['ffmpeg','-v','error','-framerate','10','-i',str(d/'%03d.png'),'-c:v','libx264','-crf','18','-pix_fmt','yuv420p',str(src)],check=True)
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None,headless=True,args=['--no-sandbox'])
    page=browser.new_page(accept_downloads=True);page.goto(os.environ['CLEARLAYER_URL'])
    page.locator('#files').set_input_files(str(src))
    page.locator('#export:not([disabled])').wait_for()
    assert page.locator('#preset').input_value()=='auto'
    with page.expect_download(timeout=90000) as download:page.locator('#export').click()
    download.value.save_as(out);browser.close()
    def frame(path,t):
        raw=subprocess.check_output(['ffmpeg','-v','error','-ss',str(t),'-i',str(path),'-frames:v','1','-f','image2pipe','-vcodec','png','-'])
        return Image.open(io.BytesIO(raw)).convert('RGB')
    for t,box in zip([.5,1.5,2.5],sections):
        before,after=frame(src,t),frame(out,t)
        if box:
            x,y,s=box; region=(x,y,x+s,y+s)
            base=Image.new('RGB',(s,s),bg)
            err=lambda image:sum(ImageStat.Stat(ImageChops.difference(image.crop(region),base)).mean)/3
            b,a=err(before),err(after)
            assert a<b*.55,(t,b,a)
        else:
            err=sum(ImageStat.Stat(ImageChops.difference(before,after)).mean)/3
            assert err<3,err
    print('PASS moving overlay: both shifted marks reduced; unmarked scene preserved')
