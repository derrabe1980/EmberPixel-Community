from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
import tempfile


def make_strip(path, exponent):
    image = Image.new('L', (880, 100))
    image.putdata([round(230 - 180*(x//80/10)**exponent) for x in range(880)]*100)
    image.save(path)


with tempfile.TemporaryDirectory() as folder, sync_playwright() as pw:
    photo = Path(folder)/'strip.png'
    for engine in (pw.firefox, pw.chromium):
        browser = engine.launch()
        p = browser.new_page(offline=True, viewport=dict(width=1440, height=900))
        errors = []
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.set_default_timeout(14000)
        p.goto(Path('index.html').resolve().as_uri())
        def ready():
            p.wait_for_function("document.getElementById('status').textContent==='Ready'")
        ready()
        p.click('[data-step="2"]')
        p.select_option('#material', label='Basswood')
        p.click('#calibrate summary')
        p.fill('#testDpi', '254')
        for exponent, recommendation in [(1,254), (.55,229), (1.5,279)]:
            make_strip(photo, exponent)
            p.set_input_files('#stripPhoto', photo)
            p.wait_for_function("dpi=>document.querySelector('#dpiResult').textContent.includes(dpi+' DPI')", arg=recommendation)
            assert float(p.input_value('#dpi')) == 254
            assert str(recommendation) in p.text_content('#dpiAdviceResult')
        p.click('#nextStripDpi')
        assert float(p.input_value('#testDpi')) == 279
        assert float(p.input_value('#dpi')) == 254
        with p.expect_download() as d:
            p.click('#makeStrip')
        with Image.open(d.value.path()) as png:
            assert png.size == (967,110)
        p.click('#useTestDpi')
        ready()
        assert float(p.input_value('#dpi')) == 279
        assert abs(float(p.input_value('#spacing')) - 25.4/279) < 1e-8
        assert 'paused' in p.text_content('#profileState')
        p.click('#undo')
        ready()
        assert float(p.input_value('#dpi')) == 254
        assert 'active' in p.text_content('#profileState')
        p.click('#forgetStrip')
        assert p.locator('#dpiCalibration').is_hidden()
        assert p.locator('#dpiAdvice').is_hidden()
        assert not errors, errors
        browser.close()
        print(engine.name, 'DPI calibration passed')
