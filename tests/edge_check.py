"""Browser end-to-end edge cases: rotated/delayed MP4, queue, scan, privacy and EXIF orientation."""
import os, tempfile, subprocess, json, pathlib
from PIL import Image, ImageOps
from playwright.sync_api import sync_playwright
def ff(*args):subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-y",*args],check=True)
def probe(path):return json.loads(subprocess.check_output(["ffprobe","-v","error","-show_streams","-of","json",path]))["streams"]
def fixture(tmp):
 img=Image.new("RGB",(640,480),(18,33,48))
 flat=tmp+"/flat.png";img.save(flat)
 mask=Image.open(pathlib.Path(__file__).resolve().parents[1]/"assets/sparkle-48.png").resize((30,30)).convert("RGB")
 alpha=mask.getchannel('R');img.paste(Image.new('RGB',(30,30),(255,255,255)),(590,430),alpha)
 marked=tmp+"/marked.png";img.save(marked)
 rotated=tmp+"/portrait-rotated.mp4";base=tmp+"/base.mp4"
 ff("-f","lavfi","-i","testsrc2=size=320x240:rate=15:duration=1.5","-itsoffset","0.25","-f","lavfi","-i","anullsrc=r=48000:cl=stereo","-t","1.5","-c:v","libx264","-pix_fmt","yuv420p","-c:a","aac",base)
 ff("-display_rotation","90","-i",base,"-map","0","-c","copy",rotated)
 oriented=tmp+"/oriented.jpg";q=Image.new("RGB",(48,30),(10,100,200));q.paste((220,50,10),(0,0,20,12));exif=Image.Exif();exif[274]=6;exif[315]="Private author";q.save(oriented,quality=94,exif=exif)
 bad=tmp+"/bad.jpg";pathlib.Path(bad).write_bytes(b"not a JPEG")
 return flat,marked,rotated,oriented,bad
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as p:
 flat,marked,rotated,oriented,bad=fixture(tmp)
 args={"headless":True,"args":["--no-sandbox"]}
 if os.environ.get("CHROMIUM"):args["executable_path"]=os.environ["CHROMIUM"]
 browser=p.chromium.launch(**args);pg=browser.new_page(viewport={"width":1440,"height":1000},accept_downloads=True);errors=[];requests=[]
 pg.on("pageerror",lambda e:errors.append(str(e)));pg.on("request",lambda r:requests.append(r.url))
 url=os.environ.get("CLEARLAYER_URL","http://127.0.0.1:8000");pg.goto(url)
 pg.locator("#files").set_input_files(bad);pg.locator("#status[data-kind=error]").wait_for(state="visible");assert pg.locator("#export").is_disabled()
 pg.locator("#clear").click();pg.locator("#files").set_input_files([flat,marked]);pg.locator("#export:not([disabled])").wait_for(state="visible")
 pg.locator("#detect").click();pg.locator("#status[data-kind=warn]").wait_for(state="visible");assert pg.locator("#gain").input_value()=="0"
 assert "No confident" in pg.locator("#status").inner_text()
 pg.locator("#format").select_option("image/webp");pg.locator("#quality").fill("81")
 pg.locator("#queue button[aria-current]").nth(1).click();pg.locator("#export:not([disabled])").wait_for(state="visible")
 pg.locator("#detect").click();pg.get_by_text("Match score",exact=False).wait_for(state="visible")
 assert float(pg.locator("#match").inner_text().split()[-1])>.7
 pg.locator("#queue button[aria-current]").nth(0).click();pg.locator("#export:not([disabled])").wait_for(state="visible")
 assert pg.locator("#format").input_value()=="image/webp" and pg.locator("#quality").input_value()=="81"
 pg.locator("#queue button[aria-label='Remove flat.png']").click();assert pg.locator("#queueCount").inner_text()=="1 / 2"
 pg.locator("#clear").click()
 pg.locator("#files").set_input_files(rotated);pg.locator("#export:not([disabled])").wait_for(state="visible");assert pg.locator("#dimensions").inner_text()=="240 × 320 px"
 pg.locator("#gain").fill("0")
 with pg.expect_download(timeout=60000) as d:pg.locator("#export").click()
 out=tmp+"/rotated-export.mp4";d.value.save_as(out)
 source=probe(rotated);dest=probe(out);sv=next(x for x in source if x["codec_type"]=="video");sa=next(x for x in source if x["codec_type"]=="audio");dv=next(x for x in dest if x["codec_type"]=="video");da=next(x for x in dest if x["codec_type"]=="audio")
 assert (dv["width"],dv["height"])==(240,320)
 assert int(dv["nb_frames"])==int(sv["nb_frames"])
 delta1=float(sa["start_time"])-float(sv["start_time"]);delta2=float(da["start_time"])-float(dv["start_time"])
 assert abs(delta1-delta2)<.065,(delta1,delta2)
 pg.goto(url+"/metadata.html");pg.locator("#metaFiles").set_input_files(oriented);pg.locator("#metaRun").click();pg.get_by_role("button",name="Download",exact=True).wait_for()
 with pg.expect_download() as d:pg.get_by_role("button",name="Download",exact=True).click()
 clean=tmp+"/oriented-clean.jpg";d.value.save_as(clean)
 assert Image.open(clean).getexif().get(274)==6 and Image.open(clean).getexif().get(315) is None
 assert ImageOps.exif_transpose(Image.open(clean)).tobytes()==ImageOps.exif_transpose(Image.open(oriented)).tobytes()
 assert all(x.startswith(url) or x.startswith("blob:") or x.startswith("data:") for x in requests),requests
 assert not errors,errors
 print("PASS edges: invalid file recovery, low-confidence safe scan, synthetic mask detection, independent file settings, removal, portrait rotation, delayed audio, EXIF orientation, no external media requests. Audio start offsets:",round(delta1,4),round(delta2,4))
 browser.close()
