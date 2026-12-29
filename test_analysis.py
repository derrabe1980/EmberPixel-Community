from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw
import tempfile
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
    folder=Path(tmp)
    for name,start in [('dark',10),('light',150)]:
        im=Image.new('L',(400,400))
        im.putdata([start+x//5 for x in range(400)]*400)
        im.save(folder/(name+'.png'))
    im=Image.new('L',(400,400),255)
    im.save(folder/'blank.png')
    ImageDraw.Draw(im).rectangle((0,0,199,399),fill=0)
    im.save(folder/'logo.png')
    for engine in [pw.chromium,pw.firefox]:
        b=engine.launch()
        p=b.new_page(offline=True,viewport=dict(width=1440,height=930))
        errors=[]
        p.on('pageerror',lambda err:(errors.append(str(err)),print(err)))
        p.set_default_timeout(12000)
        p.goto(Path('index.html').resolve().as_uri())
        p.click('#all')
        def ready():p.wait_for_function("document.querySelector('#status').textContent==='Ready'")
        def image(name):
            p.set_input_files('#file',folder/(name+'.png'))
            p.wait_for_function("n=>document.querySelector('#nameTag').textContent===n",arg=name+'.png')
            ready()
        def recommendations():
            return p.eval_on_selector('#recList','body=>Object.fromEntries(Array.from(body.rows,r=>[r.cells[0].textContent,r.cells[2].textContent]))')
        ready()
        p.fill('#w','40')
        p.select_option('#material',label='Basswood')
        image('dark')
        assert 'Soft tones' in p.inner_text('#recTitle')
        assert p.is_visible('#recList .change') and p.is_visible('#applyAdvice')
        p.locator("#advisor").scroll_into_view_if_needed()
        p.click('#showValues')
        assert p.is_visible('#recList tr:not(.change)')
        p.click('#showValues')
        assert p.is_hidden('#recList tr:not(.change)')
        dark=recommendations()
        assert float(dark['Gamma'])>1 and float(dark['Dot coverage %'])<100
        assert p.input_value('#Gamma')=='1'
        p.select_option('#artStyle','detail')
        detailed=recommendations()
        assert detailed['Texture']!=dark['Texture']
        p.locator('#advisor').scroll_into_view_if_needed()
        p.screenshot(path='/tmp/analysis-'+engine.name+'.png')
        p.click('#applyAdvice')
        ready()
        assert recommendations()==detailed and p.is_disabled('#applyAdvice')
        assert p.input_value('#w')=='40' and p.input_value('#dpi')=='254'
        assert p.input_value('#Gamma')==detailed['Gamma']
        with p.expect_download() as d:p.click('#png')
        assert Image.open(d.value.path()).size==(400,400)
        p.click('#undo');ready()
        assert p.input_value('#Gamma')=='1' and p.input_value('#keep')=='100'
        p.click('#redo');ready();assert p.input_value('#Gamma')==detailed['Gamma']
        p.select_option('#material',label='Black slate')
        assert recommendations()['Invert image']=='On' and not p.is_checked('#invert')
        p.select_option('#mode',label='Floyd–Steinberg');ready()
        p.check('#preservePattern')
        assert recommendations()['Pattern']=='Floyd–Steinberg'
        image('light')
        assert float(recommendations()['Gamma'])<1
        image('logo')
        assert recommendations()['Pattern']=='Threshold' and recommendations()['Threshold']=='128'
        p.click('#startCrop');p.fill('#Right','55');p.click('#applyCrop');ready()
        assert p.is_hidden('#recDetails')
        p.click('#addText');p.select_option('#shade','white');ready()
        assert p.is_visible('#recDetails')
        image('blank');assert p.is_hidden('#recDetails')
        assert not errors,errors
        print(engine.name,'analysis passed')
        b.close()
