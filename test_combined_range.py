from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
import tempfile

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    for engine in (pw.firefox, pw.chromium):
        browser=engine.launch()
        page=browser.new_page(offline=True,viewport={"width":1366,"height":768})
        errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.set_default_timeout(30000)
        page.goto(Path("index.html").resolve().as_uri())
        page.click("#openStudio")
        page.click("[data-tool=compare]")
        page.select_option("#rangeDesign","standard")
        page.fill("#rMin","150")
        page.fill("#rMax","300")
        page.fill("#rCount","4")
        assert "150 / 200 / 250 / 300" in page.inner_text("#rangeInfo")
        page.fill("#rangeCarrier","200")
        assert page.is_disabled("#rangeCombined")
        assert not page.is_disabled("#rangeZip")
        page.fill("#rangeCarrier","")
        assert "100 × 46 mm" in page.inner_text("#carrierInfo")
        with page.expect_download() as dl:
            page.click("#rangeCombined")
        assert "150-300dpi-4rows-scan300dpi-100x46mm.png" in dl.value.suggested_filename
        im=Image.open(dl.value.path())
        assert im.size==(round(100*300/25.4),round(46*300/25.4))
        assert all(abs(d-300)<.5 for d in im.info["dpi"])
        assert abs(im.width*25.4/im.info['dpi'][0]-100)<.01 and abs(im.height*25.4/im.info['dpi'][1]-46)<.01
        im=im.convert("L")
        assert set(im.getdata())=={0,255}, "Composite must remain binary, without re-dithering"
        for j in range(3):
            gap_y=round((12*j+11)*im.height/46)
            assert im.crop((0,gap_y,im.width,gap_y+1)).getextrema()==(255,255)
        for j in range(4):
            middle=round((12*j+5)*im.height/46)
            assert im.getpixel((im.width-10,middle))==0
        # Simulated actual scan; the 250 DPI row has the most linear response.
        img=Image.new("RGB",(1100,506),"white")
        draw=ImageDraw.Draw(img)
        for j,gamma in enumerate([.55,1.6,1,.65]):
            for i in range(11):
                v=round(230-180*(i/10)**gamma)
                draw.rectangle((220+80*i,132*j,299+80*i,132*j+109),fill=(v,v,v))
        path=Path(tmp)/"combined-scan.png"
        img.save(path)
        page.evaluate("""() => {
            trials.set(254,{profile:{dpi:254,paper:'#ffffff',ink:'#000000',curve:Array.from({length:11},(_,i)=>i/10)},rating:0})
        }""")
        page.set_input_files("#rangePhoto",path)
        page.wait_for_function("!document.getElementById('rangeReview').hidden")
        page.click("#rangeRead")
        assert "Best screened candidate: 250 DPI" in page.inner_text("#combinedBest"),page.inner_text("#rangeStatus")
        assert page.locator("#combinedRanks p").count()==4
        assert page.evaluate("trials.size===1 && trials.has(254)"), "Combined scan must not modify native profiles"
        page.click("#combinedUse")
        assert page.input_value("#dpi")=="250"
        assert not errors,errors
        print(engine.name,"combined sheet passed")
        browser.close()
