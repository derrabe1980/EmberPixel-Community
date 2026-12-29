from playwright.sync_api import sync_playwright
from pathlib import Path

with sync_playwright() as pw:
    for engine in [pw.chromium, pw.firefox]:
        browser = engine.launch()
        page = browser.new_page(offline=True, viewport=dict(width=1366, height=768))
        page.set_default_timeout(10000)
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(Path('index.html').resolve().as_uri())
        page.click('#all')
        page.click('.patternGuide summary')
        names = page.locator('#guide dt').all_text_contents()
        tips = page.locator('#guide dd').all_text_contents()
        assert len(set(tips)) == len(names) == 12
        page.click('.patternGuide summary')
        for selector, output in [('#mode','#tipA')]:
            assert page.locator(selector+' option').all_text_contents() == names
            for name, tip in zip(names,tips):
                page.select_option(selector,label=name)
                assert page.inner_text(output) == name+' — '+tip
        assert not errors, errors
        print(engine.name,'passed')
        browser.close()
