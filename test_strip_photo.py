from pathlib import Path
from PIL import Image,ImageDraw
from playwright.sync_api import sync_playwright
import tempfile
with tempfile.TemporaryDirectory() as folder,sync_playwright() as pw:
    photo=Path(folder)/'wood.jpg'
    im=Image.new('RGB',(960,1280),(40,38,35))
    d=ImageDraw.Draw(im)
    d.rectangle((50,280,899,712),(218,203,178))
    d.rectangle((699,280,899,712),(197,182,159))
    for x in range(112,875):
        k=int((x-112)/763*11)
        v=int((215-109*(k/10)**.85)*(1 if x<699 else .91))
        y=450+int((x-112)*.012)
        d.line((x,y,x,y+88),(v,v-16,v-36))
    im.save(photo)
    for engine in (pw.firefox,pw.chromium):
        b=engine.launch()
        p=b.new_page(offline=True,viewport=dict(width=1366,height=768))
        p.set_default_timeout(8000)
        errors=[]
        p.on('pageerror',lambda e:(errors.append(e),print(e)))
        p.goto(Path('index.html').resolve().as_uri())
        p.wait_for_function("document.getElementById('status').textContent==='Ready'")
        p.click('[data-step="2"]')
        p.select_option('#material',label='Basswood')
        p.click('#calibrate summary')
        def load():
            p.set_input_files('#stripPhoto',photo)
            p.wait_for_selector('#scan[open]')
        load()
        bounds=[int(p.input_value('#scan'+side)) for side in ('Left','Top','Right','Bottom')]
        print(engine.name,bounds,p.inner_text('#scanNote'))
        p.screenshot(path='/tmp/scan'+engine.name+'.png')
        assert all(abs(v-n)<32 for v,n in zip(bounds,[112,454,875,543]))
        assert 'compensated' in p.inner_text('#scanNote')
        p.click('#useBand')
        assert 'active' in p.inner_text('#profileState')
        old=p.inner_text('#stripMsg')
        load()
        p.fill('#scanRight','0')
        assert p.is_disabled('#useBand')
        r=p.locator('#scanImage').bounding_box()
        def move(x,y):p.mouse.move(r['x']+r['width']*x/960,r['y']+r['height']*y/1280)
        move(112,454);p.mouse.down();move(875,543);p.mouse.up()
        assert p.is_enabled('#useBand')
        p.uncheck('#balance')
        assert 'strip only' in p.inner_text('#scanNote')
        p.click('#cancelBand')
        assert old==p.inner_text('#stripMsg')
        Image.new('L',im.size,185).save(photo)
        load()
        assert p.is_disabled('#useBand')
        p.press('#cancelBand','Escape')
        assert old==p.inner_text('#stripMsg')
        assert not errors,errors
        b.close()
        im.save(photo)
