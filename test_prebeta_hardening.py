from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
import json

with sync_playwright() as pw:
    for engine in (pw.firefox,pw.chromium):
        b=engine.launch()
        p=b.new_page(offline=True,viewport={"width":1366,"height":768})
        p.set_default_timeout(30000)
        errors=[]
        p.on("pageerror",lambda e:errors.append(str(e)))
        p.on("dialog",lambda d:d.accept())
        p.goto(Path("index.html").resolve().as_uri())
        p.wait_for_function("document.querySelector('#status').textContent==='Ready'")
        p.click("#openStudio")
        p.click("[data-tool=compare]")
        assert p.input_value("#rangeDesign")=="enhanced"
        p.fill("#rMin","150")
        p.fill("#rMax","300")
        p.fill("#rCount","4")
        assert "100 × 82 mm" in p.inner_text("#carrierInfo")
        with p.expect_download() as dl:
            p.click("#rangeCombined")
        target=Image.open(dl.value.path()).convert("L")
        assert target.size==(round(100*300/25.4),round(82*300/25.4))
        assert set(target.getdata())=={0,255}
        # Verify the projection math and that absolute contrast improves rank.
        assert p.evaluate("""() => {
          const f=solveProjection([[0,0],[10,0],[10,10],[0,10]],[[5,6],[25,6],[25,36],[5,36]]);
          const q=f(5,5);return Math.abs(q[0]-15)<1e-6&&Math.abs(q[1]-21)<1e-6;
        }""")
        assert p.evaluate("""() => {
          const curve=Array.from({length:11},(_,i)=>i/10);
          return qualityScore({dpi:200,paper:'#eeeeee',ink:'#222222',curve}).score >
                 qualityScore({dpi:150,paper:'#777777',ink:'#444444',curve}).score;
        }""")
        # Synthetic fiducials exercise detection and correction, not physical print quality.
        assert p.evaluate("""() => {
          const c=document.createElement('canvas');c.width=1320;c.height=1020;
          const a=c.getContext('2d');a.fillStyle='white';a.fillRect(0,0,c.width,c.height);
          a.fillStyle='black';for(const x of [10,1270])for(const y of [10,970])a.fillRect(x,y,40,40);
          // A dark area ensures the percentile-based registration threshold sees ink.
          a.fillRect(300,300,400,150);
          const pts=markerComponents(c,sheetSize());
          const fixed=rectifySheet(c,pts,true,sheetSize());
          return Math.abs(fixed.width/fixed.height-132/102)<0.01;
        }""")
        p.click("[data-tool=profiles]")
        p.evaluate("""() => {
          ['MCore','CO2','80 W','Basswood 3 mm','10 %','100 mm/s','N/A'].forEach((v,i)=>document.getElementById('meta'+(i+1)).value=v);
          document.getElementById('setupFocus').value='0 mm';
          applyStrip({dpi:val('dpi'),paper:'#eeeeee',ink:'#222222',curve:Array.from({length:11},(_,i)=>i/10)});
        }""")
        assert p.evaluate("!!activeStrip()")
        p.evaluate("document.getElementById('meta2').value='Fiber'")
        assert p.evaluate("activeStrip()===null")
        p.click('#profiles summary:has-text("Share setup with EmberMaterial")')
        with p.expect_download() as dl:
            p.click("#sharedExport")
        profile=json.loads(Path(dl.value.path()).read_text())
        assert profile["emberSharedMaterial"]==1 and profile["profile"]["laser"]=="Fiber" and profile["profile"]["calibrated"] is False
        # Round-trip a project including the setup and decoded sample raster.
        p.click("#closeStudio")
        p.wait_for_function("document.querySelector('#status').textContent==='Ready'")
        with p.expect_download() as proj:
            p.click("#saveProject")
        saved=proj.value.path()
        document=json.loads(Path(saved).read_text())
        assert document["emberPixelProject"]==1 and document["sourcePng"].startswith("data:image/png;base64,")
        p.evaluate("document.getElementById('meta2').value='Other'")
        p.set_input_files("#loadProject",saved)
        p.wait_for_function("document.querySelector('#projectStatus').textContent.includes('Project restored')")
        assert p.evaluate("document.getElementById('meta2').value==='Fiber'")
        assert p.evaluate("activeStrip()===null")
        assert not errors,errors
        print(engine.name,"pre-beta hardening checks passed")
        b.close()
