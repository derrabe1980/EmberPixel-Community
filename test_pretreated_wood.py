"""Regression: generic dark-mark wood preset is optional and export-consistent."""
from pathlib import Path
from io import BytesIO
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
import json
import tempfile


with tempfile.TemporaryDirectory() as folder, sync_playwright() as pw:
    folder = Path(folder)
    photo = folder / 'tonal-photo.png'
    # A smooth representative tone ramp with deep shadow detail and highlights.
    im = Image.new('L', (400, 280))
    im.putdata([max(0, min(255, round(8 + 236*x/399 + 7*((y%28)-14)/14)))
                for y in range(280) for x in range(400)])
    im.save(photo)
    logo = folder / 'line-art.png'
    art = Image.new('L', (400, 280), 255)
    ImageDraw.Draw(art).rectangle((0, 0, 179, 279), fill=0)
    art.save(logo)
    for engine in (pw.chromium, pw.firefox):
        browser = engine.launch()
        page = browser.new_page(offline=True, viewport={'width': 1500, 'height': 1000}, accept_downloads=True)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('dialog', lambda d: d.accept())
        page.set_default_timeout(20000)
        page.goto(Path('index.html').resolve().as_uri())
        def ready():
            page.wait_for_function("document.querySelector('#status').textContent==='Ready'")
        def load(path):
            page.set_input_files('#file', path)
            page.wait_for_function("n=>document.querySelector('#nameTag').textContent===n", arg=path.name)
            ready()
        def suggestions():
            return page.evaluate('suggested')
        def proof_marks():
            return page.evaluate("()=>{const im=proofCache.im;let n=0;for(let i=0;i<im.data.length;i+=4)if(im.data[i]===0)n++;return n/(im.width*im.height)}")
        def export():
            page.evaluate('showStep(4)'); ready()
            before = page.locator('#saveAgain').get_attribute('href')
            page.click('#png')
            page.wait_for_function("old=>$('saveAgain').getAttribute('href')!==old && $('job').textContent.startsWith('Download requested')", arg=before)
            raw = page.evaluate("async()=>Array.from(new Uint8Array(await (await fetch($('saveAgain').href)).arrayBuffer()))")
            return Image.open(BytesIO(bytes(raw))).convert('L')
        ready(); load(photo)
        page.evaluate('showStep(1)'); page.fill('#w','40'); page.fill('#dpi','254'); ready()
        page.evaluate('showStep(2)'); page.select_option('#artStyle','photo')
        page.select_option('#mode',label='Stucki'); page.check('#preservePattern'); ready()
        page.select_option('#material',label='Basswood'); ready()
        regular = suggestions(); assert regular
        untouched = export(); page.evaluate('showStep(2)')
        page.select_option('#material',label='Pretreated Wood'); ready()
        assert page.is_visible('#pretreatedNote') and page.is_hidden('#calibrate')
        lighter = suggestions(); assert lighter['Brightness'] > regular['Brightness']
        assert lighter['keep'] < regular['keep'] and lighter['invert'] is False
        assert lighter['mode'] == regular['mode'] == 'Stucki'
        assert page.input_value('#Brightness') == '0'
        assert export().tobytes() == untouched.tobytes(), 'Surface selection must remain preview-only'
        page.evaluate('showStep(3)'); assert 'brightness lift' in page.locator('#recWhy').text_content()
        page.click('#applyAdvice'); ready()
        assert page.is_disabled('#applyAdvice'), 'Advice must be idempotent'
        assert page.input_value('#Brightness') == str(lighter['Brightness'])
        result = export(); before_black = untouched.histogram()[0]; after_black = result.histogram()[0]
        assert result.size == untouched.size == (400, 280)
        assert 0 < after_black < before_black, (after_black,before_black)
        assert result.histogram()[0] + result.histogram()[255] == result.width*result.height
        assert abs(proof_marks()-after_black/(400*280)) < .0001
        # Switching raw/finish view must not alter the marks or dimensions.
        page.evaluate('showStep(2)'); page.check('#rawCheck'); ready()
        assert export().tobytes() == result.tobytes()
        page.evaluate('showStep(3); $("presets").open=true')
        with page.expect_download() as d: page.click('#savePreset')
        preset = d.value.path()
        assert json.loads(preset.read_text())['settings']['material']=='Pretreated Wood'
        page.evaluate('showStep(2)'); page.select_option('#material',label='Basswood')
        page.evaluate('showStep(3); $("presets").open=true'); page.set_input_files('#loadPreset',preset)
        page.wait_for_function("$('pmsg').textContent.startsWith('Loaded ')"); ready()
        assert page.input_value('#material')=='Pretreated Wood'
        assert export().tobytes() == result.tobytes()
        with page.expect_download() as d: page.click('#saveProject')
        project = d.value.path(); data = json.loads(project.read_text())
        assert data['appVersion']==Path('VERSION').read_text(encoding='utf-8').strip() and data['values']['material']=='Pretreated Wood'
        assert data['values']['Brightness'] == str(lighter['Brightness'])
        page.evaluate('showStep(2)'); page.select_option('#material',label='Basswood')
        page.set_input_files('#loadProject',project); page.wait_for_function("$('projectStatus').textContent.startsWith('Project restored')")
        ready(); assert page.input_value('#material')=='Pretreated Wood'
        assert export().tobytes() == result.tobytes()
        # For binary/threshold work there is no extra treatment-driven tone or thinning.
        page.evaluate('showStep(1)'); load(logo)
        page.evaluate('showStep(2)'); page.select_option('#artStyle','line'); page.uncheck('#preservePattern'); ready()
        line = suggestions(); assert line['mode']=='Threshold' and line['Brightness']==0 and line['keep']==100
        assert not errors, errors
        print(engine.name, 'pretreated wood passed:', before_black, '->', after_black, 'marked pixels', flush=True)
        browser.close()
