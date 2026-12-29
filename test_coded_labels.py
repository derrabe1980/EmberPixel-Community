from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
import json

with sync_playwright() as pw:
    for engine in (pw.firefox,pw.chromium):
        b=engine.launch()
        p=b.new_page(offline=True,viewport={"width":1366,"height":768})
        p.set_default_timeout(40000)
        errors=[]
        p.on("pageerror",lambda e:errors.append(str(e)))
        p.goto(Path("index.html").resolve().as_uri())
        p.click("#openStudio")
        p.click("[data-tool=compare]")
        p.select_option("#rangeMode","custom")
        p.fill("#rangeCustom","200, 150, 275, 210, 300, 225")
        assert p.evaluate("rangeValues()")==[200,150,275,210,300,225]
        assert p.evaluate("""() => [2,4,6,10,20].every(n=>{const ds=Array.from({length:n},(_,i)=>200+i*10),g=combinedGeometry(ds);return Number.isInteger(g.W)&&Number.isInteger(g.H)&&g.W<=100&&g.H<=150&&g.w>0&&g.h>0})""")
        assert "100 × 124 mm" in p.inner_text("#carrierInfo")
        assert "scan at 300 DPI" in p.inner_text("#carrierInfo")
        p.fill("#rangeCustom","200, 150, 200")
        assert p.is_disabled("#rangeCombined")
        p.fill("#rangeCustom","200, 150, 275, 210, 300, 225")
        assert p.evaluate("""() => [61,150,200,250,300,2540].every(d=>readLabelBits(dpiLabelBits(d))===d)""")
        assert p.evaluate("""() => {const b=dpiLabelBits(200);b[3]^=1;return readLabelBits(b)===null}""")
        with p.expect_download() as dl:p.click("#rangeCombined")
        scan=dl.value.path()
        im=Image.open(scan)
        assert im.size==(round(100*300/25.4),round(124*300/25.4))
        assert all(abs(d-300)<.5 for d in im.info["dpi"])
        # Change the configured range to prove that decoding reads physical row labels.
        p.select_option("#rangeMode","even")
        p.fill("#rMin","100");p.fill("#rMax","400");p.fill("#rCount","4")
        p.set_input_files("#rangePhoto",scan)
        p.wait_for_function("document.querySelector('#rangeLabelStatus').textContent.includes('Detected 6 coded labels')")
        assert p.input_value("#rangeMode")=="custom"
        assert p.evaluate("rangeValues()")==[200,150,275,210,300,225]
        assert p.evaluate("sheetRects(sheetPhoto.width,sheetPhoto.height).length")==6
        assert p.is_enabled("#rangeRead")
        assert not errors,errors
        print(engine.name,"custom DPI labels passed")
        b.close()
