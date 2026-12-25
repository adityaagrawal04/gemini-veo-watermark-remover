import os, tempfile, time, pathlib, zipfile
from playwright.sync_api import sync_playwright
url=os.environ.get("CLEARLAYER_URL","http://127.0.0.1:8000")
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM") or None,headless=True,args=["--no-sandbox"])
    page=browser.new_page(viewport={"width":1440,"height":1000},accept_downloads=True)
    errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(url);page.locator("#heroDemo").click()
    page.locator("#export").wait_for(state="visible")
    page.locator("#export:not([disabled])").wait_for(state="visible")
    assert page.locator("#dimensions").inner_text()=="1200 × 800 px"
    page.locator("#split").fill("83")
    assert "83%" in page.locator("#afterCanvas").get_attribute("style")
    page.locator("#gain").fill("83")
    page.wait_for_timeout(150);assert page.locator("#gainVal").inner_text()=="83%"
    page.locator("#zoomToggle").click();assert page.locator("#loupe").is_visible();page.locator("#zoomToggle").click()
    page.locator("#reset").click()
    page.wait_for_timeout(150);assert page.locator("#gainVal").inner_text()=="100%"
    # Verify exact unaffected pixels and removal in sample overlay area.
    stats=page.evaluate("""()=>{let b=document.getElementById('beforeCanvas'),a=document.getElementById('afterCanvas');let x=b.getContext('2d').getImageData(0,0,b.width,b.height).data,y=a.getContext('2d').getImageData(0,0,a.width,a.height).data;let changed=0,out=0;for(let i=0;i<x.length;i+=4){if(x[i]!==y[i]||x[i+1]!==y[i+1]||x[i+2]!==y[i+2]){changed++;if(i/4%b.width<1100||Math.floor(i/4/b.width)<700)out++;}}return {changed,out}}""")
    assert stats["changed"]>50 and stats["out"]==0,stats
    with page.expect_download() as d: page.locator("#export").click()
    d.value.save_as(tmp+"/output.png");assert pathlib.Path(tmp+"/output.png").stat().st_size>1000
    page.locator("#demo").click();page.locator("#batch:not([disabled])").wait_for(state="visible")
    with page.expect_download() as d: page.locator("#batch").click()
    d.value.save_as(tmp+"/batch.zip")
    with zipfile.ZipFile(tmp+"/batch.zip") as z:
        assert len(z.namelist())==2 and z.testzip() is None
    page.locator("#clear").click();assert page.locator("#empty").is_visible()
    page.locator("#heroDemo").click();page.locator("#export:not([disabled])").wait_for(state="visible")
    page.evaluate("window.scrollTo(0,0)");page.wait_for_timeout(300);page.screenshot(path=os.path.join(tempfile.gettempdir(),"clearlayer-desktop.png"),full_page=True)
    mobile=browser.new_page(viewport={"width":390,"height":844},is_mobile=True,has_touch=True)
    mobile.goto(url);mobile.locator("#heroDemo").click();mobile.locator("#export:not([disabled])").wait_for(state="visible")
    assert mobile.evaluate("document.documentElement.scrollWidth<=window.innerWidth+2")
    mobile.evaluate("window.scrollTo(0,0)");mobile.wait_for_timeout(300);mobile.screenshot(path=os.path.join(tempfile.gettempdir(),"clearlayer-mobile.png"),full_page=True)
    assert not errors,errors
    print("PASS browser: demo, split, tuning, mask region, PNG, batch ZIP, reset, mobile; changed pixels:",stats)
    print("WebCodecs:",page.evaluate("typeof VideoEncoder !== 'undefined'"))
    browser.close()
