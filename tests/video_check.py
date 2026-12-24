"""Run with a locally served app; fixture is a generated pattern plus silence."""
import os, tempfile, subprocess, json
from playwright.sync_api import sync_playwright
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p:
    src=tmp+"/fixture.mp4";out=tmp+"/output.mp4"
    subprocess.run(["ffmpeg","-v","error","-f","lavfi","-i","testsrc2=size=320x240:rate=15:duration=1.4","-f","lavfi","-i","anullsrc=r=48000:cl=stereo","-shortest","-c:v","libx264","-pix_fmt","yuv420p","-c:a","aac","-y",src],check=True)
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM","/usr/bin/chromium"),headless=True,args=["--no-sandbox"])
    pg=browser.new_page(accept_downloads=True);pg.goto(os.environ.get("CLEARLAYER_URL","http://127.0.0.1:8000"))
    pg.locator("#files").set_input_files(src)
    pg.locator("#export:not([disabled])").wait_for(state="visible")
    pg.locator("#gain").fill("0")
    with pg.expect_download(timeout=45000) as d:pg.locator("#export").click()
    d.value.save_as(out)
    streams=json.loads(subprocess.check_output(["ffprobe","-v","error","-show_streams","-of","json",out]))["streams"]
    v=next(s for s in streams if s["codec_type"]=="video");a=next(s for s in streams if s["codec_type"]=="audio")
    assert (v["width"],v["height"],int(v["nb_frames"]))==(320,240,21)
    assert a["codec_name"]=="aac" and v["codec_name"]=="h264"
    assert abs(float(v["duration"])-float(a["duration"]))<.1
    browser.close()
    print("PASS MP4: H.264 320×240, 21 frames, AAC retained, audio/video timing within 0.1s")
