from pathlib import Path
from io import BytesIO
import json,tempfile,zipfile,math,base64,re
from PIL import Image,ImageDraw
from playwright.sync_api import sync_playwright

with tempfile.TemporaryDirectory() as folder,sync_playwright() as pw:
    f=Path(folder)/'sizing.png';im=Image.new('L',(580,860),40);d=ImageDraw.Draw(im)
    # Nonwhite content touches all 4 edges, with distinctive interior and sides.
    d.rectangle((0,0,579,80),fill=80);d.rectangle((0,780,579,859),fill=120)
    d.rectangle((0,81,90,779),fill=90);d.rectangle((490,81,579,779),fill=180);im.save(f)
    for engine in (pw.chromium,pw.firefox):
        b=engine.launch();p=b.new_page(offline=True,viewport={'width':1500,'height':1000},accept_downloads=True)
        errors=[];p.on('pageerror',lambda error:errors.append(str(error)));p.on('dialog',lambda d:d.accept());p.set_default_timeout(20000)
        p.goto(Path('index.html').resolve().as_uri())
        def ready():p.wait_for_function("document.querySelector('#status').textContent==='Ready'")
        def select(mode):
            p.evaluate('showStep(1)');p.select_option('#canvasFit',mode);ready()
        def file(kind):
            p.evaluate('showStep(4)');ready();p.evaluate('id=>{let e=$(id);while(e){if(e.tagName==="DETAILS")e.open=true;e=e.parentElement}}',kind)
            with p.expect_download() as dl:p.click('#'+kind)
            return Path(dl.value.path()).read_bytes(),dl.value.suggested_filename
        def img(kind='png'):
            data,name=file(kind);return Image.open(BytesIO(data)).convert('L'),name,data
        def assert_full(o):
            assert o.size==(465,685),o.size
            assert max(o.crop((464,0,465,685)).getdata())<255
            assert max(o.crop((0,684,465,685)).getdata())<255
        ready();p.set_input_files('#file',f);p.wait_for_selector('text=sizing.png');ready();p.uncheck('#lock');p.fill('#w','58.01');p.fill('#h','86.01');p.fill('#dpi','200');p.evaluate("$('mode').value='Grayscale';schedule()")
        ready();assert p.input_value('#canvasFit')=='fill'
        assert p.evaluate('options.aw===465 && options.ah===685 && options.rect[2]<580 && options.rect[3]===860 || options.aw===465 && options.ah===685 && options.rect[3]<860 && options.rect[2]===580')
        assert p.evaluate('$("result").getContext("2d").getImageData(464,684,1,1).data[0]')<255
        o,name,data=img();assert_full(o);assert '59x87mm_200dpi' in name,name
        png=Image.open(BytesIO(data));assert abs(png.info['dpi'][0]-200)<.6 and abs(png.info['dpi'][1]-200)<.6
        assert_full(img('bmp')[0]);svg,_=file('svg');m=re.search(rb'href="data:image/png;base64,([A-Za-z0-9+/=]+)"',svg);assert_full(Image.open(BytesIO(base64.b64decode(m.group(1)))).convert('L'))
        select('pad');o,_,_=img();assert o.size==(465,685);assert o.getpixel((464,0))==255 and o.getpixel((0,684))==255 and o.getpixel((456,676))<255
        select('stretch');assert_full(img()[0]);assert p.evaluate('options.rect.join(",")')=='0,0,580,860'
        # Integer dimensions are unchanged, and rotation uses swapped crop axes.
        p.evaluate('showStep(1)');p.fill('#w','59');p.fill('#h','87');select('fill');assert p.evaluate('options.rect.join(",")')=='0,0,580,860'
        geometry=p.evaluate("() => {const a=wholeMillimeterFit([5,10,580,860],86.01,58.01,200,1,'fill');return a}")
        assert geometry['W']==87 and geometry['H']==59 and (geometry['rect'][2]<580 or geometry['rect'][3]<860)
        # The original crop stays unchanged; old projects restore padding.
        p.evaluate('showStep(1)');p.fill('#w','58.01');p.fill('#h','86.01');ready()
        with p.expect_download() as dl:p.click('#saveProject')
        doc=json.loads(Path(dl.value.path()).read_text());assert doc['values']['canvasFit']=='fill'
        del doc['values']['canvasFit'];doc['appVersion']='2.33';old=Path(folder)/'old.emberpixel.json';old.write_text(json.dumps(doc))
        p.set_input_files('#loadProject',old);p.wait_for_function("document.querySelector('#projectStatus').textContent.startsWith('Project restored')");ready();assert p.input_value('#canvasFit')=='pad';o,_,_=img();assert o.getpixel((464,0))==255
        select('fill');p.evaluate('showStep(1)');p.click('#undo');ready();assert p.input_value('#canvasFit')=='pad';p.click('#redo');ready();assert p.input_value('#canvasFit')=='fill'
        # Actual user-facing size controls for the guide.
        if engine.name=='chromium':
            p.evaluate('showStep(1)');p.locator('#setup').screenshot(path='docs/screenshots/05b-size-controls.jpg',quality=92)
        assert not errors,errors;print(engine.name,'whole-mm sizing modes passed',flush=True);b.close()
