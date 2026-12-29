from pathlib import Path
import tempfile
from PIL import Image
from playwright.sync_api import sync_playwright

with tempfile.TemporaryDirectory() as folder, sync_playwright() as pw:
    photo = Path(folder)/'gradient.png'
    im = Image.new('L', (400,300))
    im.putdata([(x+2*y)%256 for y in range(300) for x in range(400)])
    im.save(photo)
    for engine in [pw.chromium, pw.firefox]:
        b = engine.launch()
        p = b.new_page(offline=True, viewport=dict(width=1366,height=768))
        errors = []
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.set_default_timeout(10000)
        p.goto(Path('index.html').resolve().as_uri())
        def ready():
            p.wait_for_function("document.getElementById('status').textContent==='Ready'")
        def check(n):
            assert p.locator('#pages > section:visible').count()==1
            assert p.is_visible(f'#pages > section:nth-child({n})')
            assert p.is_visible(f'[data-step="{n}"][aria-current]')
            assert p.is_visible('#result')
        ready()
        check(1)
        p.screenshot(path='/tmp/steps-'+engine.name+'.png')
        p.set_input_files('#file',photo)
        p.wait_for_selector('text=gradient.png')
        ready()
        before=p.locator('#stage').bounding_box()
        p.click('#startCrop')
        after=p.locator('#editor').bounding_box()
        print(engine.name,before,after)
        assert after['height']>=min(before['height'],before['width']*.75)-1
        p.screenshot(path='/tmp/crop29-'+engine.name+'.png')
        p.fill('#Left','25')
        p.click('#applyCrop')
        p.fill('#w','30')
        ready()
        assert float(p.input_value('#h'))==30
        p.click('#next')
        check(2)
        p.select_option('#material',label='Basswood')
        p.select_option('#artStyle','detail')
        p.select_option('#mode',label='Stucki')
        p.check('#preservePattern')
        ready()
        p.click('#next')
        check(3)
        p.screenshot(path='/tmp/rec29-'+engine.name+'.png')
        assert p.is_visible('#recList .change') and p.is_visible('#applyAdvice')
        assert p.locator('#applyAdvice').bounding_box()['y'] < p.viewport_size['height']
        p.click('#showValues')
        assert p.is_visible('#recList tr:not(.change)')
        p.click('#showValues')
        assert p.is_hidden('#recList tr:not(.change)')
        p.click('#applyAdvice')
        ready()
        p.click('#toManual')
        assert p.locator('#manual summary').bounding_box()['y'] < p.viewport_size['height']
        p.press('#Texture','End')
        ready()
        texture = p.input_value('#Texture')
        p.click('#back')
        check(2)
        assert p.input_value('#artStyle')=='detail'
        p.select_option("#material",index=0)
        assert "Raw output" in p.text_content("#finishSummary")
        p.select_option("#material",label="Basswood")
        p.click('[data-step="4"]')
        check(4)
        assert 'Basswood' in p.inner_text('#finishSummary') and 'Stucki' in p.inner_text('#finishSummary')
        p.fill('#filename','My proof')
        p.click('[data-step="1"]')
        check(1)
        assert float(p.input_value('#Left'))==25 and float(p.input_value('#w'))==30
        p.click('[data-step="3"]')
        assert p.input_value('#Texture')==texture
        p.click('#next')
        with p.expect_download() as download:
            p.click('#png')
        assert download.value.suggested_filename=='My proof.png'
        assert Image.open(download.value.path()).size==(300,300)
        p.click('#all')
        assert p.locator('#pages > section:visible').count()==4
        assert not errors,errors
        print(engine.name,'guided workflow passed')
        b.close()
