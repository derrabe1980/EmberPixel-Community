from io import BytesIO
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

def fixture(image, compression="raw", **kwargs):
    b = BytesIO()
    image.save(b, format="TIFF", compression=compression, **kwargs)
    return b.getvalue()

rgb=Image.new("RGB",(2,2))
rgb.putdata([(255,0,0),(0,255,0),(0,0,255),(255,255,255)])
gray=Image.new("I;16",(2,1))
gray.putdata([0,65535])
# Use exact little-endian samples rather than Pillow's mode-specific putdata coercion.
gray=Image.frombytes("I;16",(2,1),bytes([0,0,255,255]))
fixtures=[(fixture(rgb,c),2,2,[255,0,0,255,0,255,0,255,0,0,255,255,255,255,255,255]) for c in ("raw","tiff_lzw","tiff_adobe_deflate","packbits")]
fixtures.append((fixture(gray),2,1,[0,0,0,255,255,255,255,255]))
with sync_playwright() as pw:
    for engine in (pw.chromium,pw.firefox):
        browser=engine.launch()
        page=browser.new_page(offline=True,viewport={"width":1366,"height":768})
        page.set_default_timeout(30000)
        errors=[]
        page.on("pageerror",lambda error: errors.append(str(error)))
        page.goto(Path("index.html").resolve().as_uri())
        for raw,w,h,pixels in fixtures:
            decoded=page.evaluate("""async bytes=>{
              const f=new File([new Uint8Array(bytes)],'test.tiff',{type:'image/tiff'});
              const c=await decodeTiffImage(f);
              return [c.width,c.height,Array.from(c.getContext('2d').getImageData(0,0,c.width,c.height).data)]
            }""",list(raw))
            assert decoded==[w,h,pixels],(engine.name,decoded)
        # Standard image picker and image layer use the same TIFF path.
        page.locator("#file").set_input_files({"name":"test.tif","mimeType":"image/tiff","buffer":fixtures[1][0]})
        page.wait_for_function("document.querySelector('#nameTag').textContent==='test.tif' && document.querySelector('#status').textContent==='Ready'")
        assert page.evaluate("[src.width,src.height]")==[2,2]
        page.locator("#addPic").set_input_files({"name":"layer.tiff","mimeType":"image/tiff","buffer":fixtures[0][0]})
        page.wait_for_function("layers.length===1 && layers[0].name==='layer.tiff'")
        assert page.evaluate("[layers[0].image.width,layers[0].image.height]")==[2,2]
        # Bad files provide an error instead of corrupting current work.
        page.locator("#file").set_input_files({"name":"broken.tif","mimeType":"image/tiff","buffer":b"not tiff"})
        page.wait_for_function("document.querySelector('#status').textContent.includes('classic TIFF')")
        assert page.evaluate("[src.width,src.height]")==[2,2]
        assert not errors,errors
        print(engine.name,"TIFF imports passed")
        browser.close()

# Packaging regression: both standalone and ZIP remain offline, and every ZIP includes the launcher.
launcher=Path("Open-EmberPixel.cmd").read_text()
workflow=Path(".github/workflows/release.yml").read_text()
assert "UrlAssociations\\https\\UserChoice" in launcher
assert "Start-Process -FilePath $browser" in launcher
assert "chrome.exe" not in launcher.lower() and "firefox.exe" not in launcher.lower()
assert 'zip "$name.zip" "$name.html" Open-EmberPixel.cmd' in workflow
