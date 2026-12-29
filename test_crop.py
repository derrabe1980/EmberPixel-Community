from playwright.sync_api import sync_playwright
from pathlib import Path
from PIL import Image
import tempfile
with tempfile.TemporaryDirectory() as folder,sync_playwright() as pw:
    f=Path(folder)/'asymmetric.png'
    im=Image.new('L',(400,300))
    im.putdata([(x//4+2*(y//4))%256 for y in range(300) for x in range(400)])
    im.save(f)
    for engine in [pw.chromium,pw.firefox]:
        b=engine.launch()
        p=b.new_page(offline=True,viewport=dict(width=1366,height=768))
        errors=[]
        p.on('pageerror',lambda e:(errors.append(e),print(e)))
        p.set_default_timeout(9000)
        p.goto(Path('index.html').resolve().as_uri())
        p.click('#all')
        def ready():p.wait_for_function("document.querySelector('#status').textContent==='Ready'")
        def save():
            ready()
            with p.expect_download() as d:p.click('#png')
            return Image.open(d.value.path()).convert('L')
        def crop():
            ready();p.click('#startCrop');p.wait_for_selector('#editor')
            assert p.is_hidden('#result') and p.is_visible('#LeftRange')
        def drag(selector,dx,dy):
            box=p.locator(selector).bounding_box()
            x=box['x']+box['width']/2;y=box['y']+box['height']/2
            p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+dx,y+dy,steps=6);p.mouse.up()
        ready();p.set_input_files('#file',f);p.wait_for_selector('text=asymmetric.png')
        p.fill('#w','40');p.select_option('#mode',label='Grayscale')
        assert save().tobytes()==im.tobytes()
        crop()
        p.screenshot(path='/tmp/crop-'+engine.name+'.png')
        drag('[data-dir=nw]',40,25)
        assert float(p.input_value('#Left'))>0 and float(p.input_value('#Top'))>0
        drag('[data-dir=e]',-30,0)
        assert float(p.input_value('#Right'))>0
        p.fill('#Left','99');assert p.is_disabled('#applyCrop')
        p.click('#cancelCrop');assert save().tobytes()==im.tobytes()
        crop()
        p.press('#LeftRange','ArrowRight')
        assert float(p.input_value('#Left'))>0
        p.fill('#Left','25');p.fill('#Top','10')
        p.screenshot(path='/tmp/trim-'+engine.name+'.png')
        p.click('#applyCrop');ready()
        assert p.is_hidden('#frame') and p.is_visible('#result')
        assert p.input_value('#h')=='36'
        p.click('#undo');assert save().tobytes()==im.tobytes()
        p.click('#redo');ready();assert p.input_value('#h')=='36'
        p.fill('#w','30')
        expected=im.crop((100,30,400,300))
        assert save().tobytes()==expected.tobytes()
        p.click('text=↻ 90°');ready()
        assert save().size==(270,300)
        p.uncheck('#lock');crop();p.fill('#Right','10');p.click('#applyCrop')
        assert save().size==(270,300)
        p.click('#full');p.wait_for_selector('#proof.expanded')
        crop();p.fill('#Left','1');p.press('#Left','Escape')
        p.wait_for_selector('#frame',state='hidden')
        assert float(p.input_value('#Left'))==25
        assert not errors,errors
        print(engine.name,'crop passed')
        b.close()
