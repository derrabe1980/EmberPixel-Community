from pathlib import Path
from playwright.sync_api import sync_playwright
import json

with sync_playwright() as pw:
    for engine in (pw.firefox, pw.chromium):
        b = engine.launch()
        p = b.new_page(offline=True)
        errors = []
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.set_default_timeout(12000)
        p.goto(Path("index.html").resolve().as_uri())
        p.wait_for_function("document.getElementById('status').textContent==='Ready'")
        p.click("#openStudio")
        p.fill("#meta0", "Fixture")
        p.click("#saveProfile")
        assert p.locator("#profileList option").count() == 1
        with p.expect_download() as dl:
            p.click("#backupProfiles")
        backup = dl.value.path()
        p.on("dialog", lambda dialog: dialog.accept())
        p.click("#deleteProfile")
        p.set_input_files("#importProfiles", backup)
        p.wait_for_function("document.getElementById('profileList').length===1")
        p.click("#restoreProfile")
        p.evaluate("""() => {
            $('material').value='Basswood'
            for(const dpi of [254,300]) applyStrip({dpi,paper:'#ffffff',ink:'#000000',curve:Array.from({length:11},(_,i)=>i/10)})
        }""")
        p.click("#openStudio")
        p.click("[data-tool=compare]")
        assert p.locator("#runs article").count() == 2
        p.locator("#runs select").first.select_option("2")
        p.locator("#runs select").last.select_option("1")
        assert "300 DPI" in p.inner_text("#bestTrial")
        p.click("[data-tool=feedback]")
        p.click("#previewReport")
        data = json.loads(p.input_value("#reportText"))
        assert "browser" not in data and "settings" not in data
        p.check("#diagnostics")
        p.click("#previewReport")
        assert "settings" in json.loads(p.input_value("#reportText"))
        assert not errors, errors
        b.close()
