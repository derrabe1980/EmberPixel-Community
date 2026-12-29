from pathlib import Path
from playwright.sync_api import sync_playwright
import json, math

with sync_playwright() as pw:
    for engine in (pw.firefox,pw.chromium):
        browser=engine.launch()
        page=browser.new_page(offline=True,viewport={"width":1366,"height":768})
        page.set_default_timeout(25000)
        errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.on("dialog",lambda d:d.accept())
        url=Path("index.html").resolve().as_uri()
        page.goto(url)
        page.wait_for_function("document.querySelector('#status').textContent==='Ready'")
        def open_defaults():
            page.click('[data-step="1"]')
            page.click("#openMachineDpi")
        def save(head,watts,dpi):
            page.fill("#machineDpiMachine","Fixture MCore")
            page.select_option("#machineDpiLaser",head)
            page.fill("#machineDpiWatts",watts)
            page.fill("#machineDpiValue",str(dpi))
            assert page.is_disabled("#machineDpiSave")
            page.check("#machineDpiConfirm")
            page.click("#machineDpiSave")
            assert "Saved startup default" in page.inner_text("#machineDpiNote"),page.inner_text("#machineDpiNote")
            assert page.input_value("#dpi")==str(dpi)
            assert math.isclose(float(page.input_value("#spacing")),25.4/dpi,abs_tol=1e-8)
            page.click("#closeStudio")
            page.wait_for_function("document.querySelector('#status').textContent==='Ready'")
        open_defaults()
        save("CO2","80",250)
        # A project-specific override must not replace the startup preset.
        page.fill("#dpi","275")
        assert page.evaluate("activeMachineDpi().dpi")==250
        page.reload()
        page.wait_for_function("document.querySelector('#status').textContent==='Ready'")
        assert page.input_value("#dpi")=="250"
        assert "CO₂" in page.inner_text("#machineDpiState")
        # Changing the material does not trigger machine recalibration or alter the default.
        page.click('[data-step="2"]')
        page.evaluate("""() => {const m=document.getElementById('material');m.selectedIndex=(m.selectedIndex+1)%m.options.length;m.dispatchEvent(new Event('input',{bubbles:true}))}""")
        assert page.input_value("#dpi")=="250"
        assert page.evaluate("activeMachineDpi().dpi")==250
        open_defaults()
        # A different laser head must not inherit the previous material settings.
        page.evaluate("""() => {document.getElementById('meta4').value='Fixture material';document.getElementById('meta5').value='Fixture power';}""")
        save("Fiber","400",300)
        assert page.evaluate("document.getElementById('meta4').value===''&&document.getElementById('meta5').value===''")
        page.reload()
        page.wait_for_function("document.querySelector('#status').textContent==='Ready'")
        assert page.input_value("#dpi")=="300" and "Fiber" in page.inner_text("#machineDpiState")
        open_defaults()
        assert page.locator("#machineDpiList option").count()==3
        co2=page.locator("#machineDpiList option").filter(has_text="CO₂").get_attribute("value")
        page.select_option("#machineDpiList",co2)
        page.click("#machineDpiActivate")
        assert page.input_value("#dpi")=="250"
        with page.expect_download() as dl:page.click("#machineDpiBackup")
        data=json.loads(Path(dl.value.path()).read_text())
        assert data["emberMachineDpi"]==1
        assert {(r["laser"],r["dpi"]) for r in data["records"]}=={("CO2",250),("Fiber",300)}
        assert all("curve" not in r for r in data["records"])
        page.click("#closeStudio")
        page.reload()
        page.wait_for_function("document.querySelector('#status').textContent==='Ready'")
        assert page.input_value("#dpi")=="250"
        assert not errors,errors
        print(engine.name,"machine DPI defaults passed")
        browser.close()
