"""Verify cancellation and rejection of unsupported extra audio tracks."""
import tempfile,os,subprocess
from playwright.sync_api import sync_playwright
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as p:
 a=tmp+'/cancel.mp4';b=tmp+'/multi.mp4'
 subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i','testsrc2=size=640x480:rate=30:duration=3','-c:v','libx264','-pix_fmt','yuv420p',a],check=True)
 subprocess.run(['ffmpeg','-v','error','-y','-i',a,'-f','lavfi','-i','anullsrc=r=48000:cl=stereo','-f','lavfi','-i','anullsrc=r=48000:cl=stereo','-map','0:v','-map','1:a','-map','2:a','-c:v','copy','-c:a','aac','-t','3',b],check=True)
 browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM") or None,headless=True,args=["--no-sandbox"])
 page=browser.new_page(accept_downloads=True);downloads=[];page.on("download",lambda d:downloads.append(d.suggested_filename));page.goto(os.environ.get("CLEARLAYER_URL","http://127.0.0.1:8000"))
 page.locator("#files").set_input_files(a);page.locator("#export:not([disabled])").wait_for(state="visible");page.locator("#export").click();page.locator("#cancel").click();page.get_by_text("Export cancelled.",exact=True).wait_for();page.locator("#export:not([disabled])").wait_for(state="visible");assert not downloads
 page.locator("#clear").click();page.locator("#files").set_input_files(b);page.locator("#export:not([disabled])").wait_for(state="visible");page.locator("#export").click();page.locator("#status[data-kind=error]").wait_for(state="visible");assert "at most one audio track" in page.locator("#status").inner_text() and not downloads
 browser.close();print("PASS cancellation: no partial download, queue recovered; two-audio-track input rejected without data loss.")
