from pathlib import Path
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
import tempfile,json,zipfile,io
with tempfile.TemporaryDirectory() as temp,sync_playwright() as pw:
    ramp=Path(temp)/'ramp.png'
    im=Image.new('L',(1000,1000))
    im.putdata([int(x*255/999) for x in range(1000)]*1000)
    im.save(ramp)
    for engine in (pw.chromium,pw.firefox):
        b=engine.launch()
        p=b.new_page(offline=True,viewport=dict(width=1440,height=900))
        errors=[]
        p.on('pageerror',lambda e: (errors.append(e),print(e)))
        p.set_default_timeout(15000)
        p.goto(Path('index.html').resolve().as_uri())
        p.click('#all')
        def ready():p.wait_for_function("document.querySelector('#status').textContent==='Ready'")
        def download(k):
            ready()
            with p.expect_download() as d:p.click('#'+k)
            return d.value.path()
        def export(k='png'):
            img=Image.open(download(k))
            assert img.size==(1000,1000) and abs(img.info['dpi'][0]-254)<.1
            return img.convert('L')
        def adjust(id,v):
            p.fill('#'+id+'o',str(v))
            p.press('#'+id+'o','Enter')
            ready()
        ready()
        p.set_input_files('#file',ramp)
        p.wait_for_selector('text=ramp.png')
        p.select_option('#material',label='Basswood')
        p.fill('#spread','35')
        p.uncheck('#wipe')
        ready()
        def proof():return p.locator('#result').evaluate('e=>e.toDataURL()')
        initial=proof()
        p.fill('#spread','95');assert proof()!=initial
        full=export()
        p.check('#rawCheck')
        assert proof()!=initial and export().tobytes()==full.tobytes()
        adjust('keep',75)
        cut=export()
        ratio=cut.histogram()[0]/full.histogram()[0]
        assert .745<ratio<.755 and ImageChops.darker(cut,full).tobytes()==full.tobytes()
        assert export('bmp').tobytes()==cut.tobytes()
        p.click('#undo');assert p.input_value('#keep')=='100'
        p.click('#redo');assert p.input_value('#keep')=='75'
        adjust('compress',40)
        assert export().histogram()[0]<cut.histogram()[0]
        p.click('#presets summary')
        f=download('savePreset')
        data=json.loads(f.read_text(encoding="utf-8"))
        assert data['settings']['keep']=='75' and data['settings']['compress']=='40'
        for k in ('keep','compress'):del data['settings'][k]
        old=Path(temp)/'old.json';old.write_text(json.dumps(data),encoding="utf-8")
        p.set_input_files('#loadPreset',old)
        p.wait_for_function("document.querySelector('#pmsg').textContent.includes('old.json')")
        assert export().tobytes()==full.tobytes()
        p.set_input_files('#loadPreset',f)
        p.wait_for_function("document.querySelector('#keep').value==='75'")
        assert p.input_value('#compress')=='40'
        p.click('text=Reset tone')
        p.select_option('#mode',label='Grayscale')
        adjust('compress',50)
        assert p.is_disabled('#keep')
        tones=export()
        assert tones.getpixel((0,0))==32
        assert tones.crop((510,0,1000,1000)).tobytes()==im.crop((510,0,1000,1000)).tobytes()
        assert not errors,errors
        print(engine.name,full.histogram()[0],cut.histogram()[0],ratio,'passed')
        b.close()
