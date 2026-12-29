from playwright.sync_api import sync_playwright
from pathlib import Path
from PIL import Image
with sync_playwright() as pw:
    for engine in [pw.chromium,pw.firefox]:
        b=engine.launch()
        p=b.new_page(offline=True,viewport=dict(width=1440,height=900))
        p.set_default_timeout(90000)
        p.goto(Path('index.html').resolve().as_uri())
        p.click('#all')
        p.wait_for_function("document.querySelector('#status').textContent==='Ready'")
        p.screenshot(path='/tmp/dp23.png')
        p.uncheck('#lock')
        p.fill('#w','711')
        p.fill('#h','411')
        p.select_option('#mode',label='Adaptive')
        p.fill('#Clarityo','30')
        p.press('#Clarityo','Enter')
        with p.expect_download() as d:p.click('#png')
        im=Image.open(d.value.path())
        assert im.size==(7110,4110) and im.info['dpi']==(254,254)
        im.verify()
        print(engine.name,'29 MP passed')
        b.close()
