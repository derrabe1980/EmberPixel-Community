from pathlib import Path
from io import BytesIO
from PIL import Image,ImageDraw
from playwright.sync_api import sync_playwright
import tempfile,math,json

with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
    f=Path(tmp)/'physical-crop-test.png';im=Image.new('RGB',(1200,900),'#38465a');d=ImageDraw.Draw(im)
    d.ellipse((340,100,860,800),fill='#c09166');d.ellipse((480,220,720,480),fill='#526983');im.save(f)
    for engine in (pw.chromium,pw.firefox):
        b=engine.launch();p=b.new_page(offline=True,viewport={'width':1500,'height':1000},accept_downloads=True);p.set_default_timeout(15000)
        errs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.on('dialog',lambda d:d.accept())
        p.goto(Path('index.html').resolve().as_uri())
        def ready():p.wait_for_function("$('status').textContent==='Ready'")
        def target(u,w,h):
            p.select_option('#cropUnit',value=u);p.fill('#cropWidth',str(w));p.fill('#cropHeight',str(h));p.click('#fitPhysical')
        def ratio():return p.evaluate('()=>{const [l,t,r,b]=bounds();return (r-l)/(b-t)}')
        def bounds():return p.evaluate('bounds()')
        def check_ratio(k):assert math.isclose(ratio(),k,rel_tol=1e-8),ratio()
        def drag(sel,dx,dy):
            r=p.locator(sel).bounding_box();x=r['x']+r['width']/2;y=r['y']+r['height']/2;p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+dx,y+dy,steps=6);p.mouse.up()
        ready();p.set_input_files('#file',f);p.wait_for_function("$('nameTag').textContent==='physical-crop-test.png'");ready();p.fill('#dpi','200');ready()
        before=[p.input_value('#unit'),p.input_value('#w'),p.input_value('#h'),bounds()]
        p.click('#startCrop');target('25.4',6.875,10);check_ratio(.6875);assert p.is_disabled('#Left')
        assert '175 x 254 mm' in p.inner_text('#cropOut'),p.inner_text('#cropOut')
        assert abs(bounds()[0]-290.625)<1e-6
        start=bounds();drag('#box',30,0);assert bounds()[0]>start[0];check_ratio(.6875)
        start=bounds();drag('[data-dir=se]',-40,-40);assert bounds()[2]-bounds()[0]<start[2]-start[0];check_ratio(.6875)
        drag('[data-dir=e]',-30,0);check_ratio(.6875)
        p.select_option('#cropUnit','1');assert math.isclose(float(p.input_value('#cropWidth')),174.625,abs_tol=1e-7);assert p.is_disabled('#applyCrop');p.click('#fitPhysical');check_ratio(.6875)
        p.click('#cancelCrop');ready();assert before==[p.input_value('#unit'),p.input_value('#w'),p.input_value('#h'),bounds()]
        p.click('#startCrop');target('25.4',6.875,10);check_ratio(.6875)
        if engine.name=='chromium':p.screenshot(path='docs/screenshots/05e-physical-crop.jpg',quality=92)
        p.click('#applyCrop');ready();assert p.input_value('#unit')=='25.4';assert math.isclose(float(p.input_value('#w')),6.875);assert math.isclose(float(p.input_value('#h')),10);assert p.is_checked('#lock');assert p.input_value('#dpi')=='200';check_ratio(.6875)
        assert p.evaluate('options.W===175&&options.H===254&&options.ow===1378&&options.oh===2000')
        p.evaluate('showStep(4)');ready()
        with p.expect_download() as dl:p.click('#png')
        out=Image.open(dl.value.path());assert out.size==(1378,2000);assert '175x254mm_200dpi' in dl.value.suggested_filename
        p.evaluate('showStep(1)');p.click('#undo');ready();assert before==[p.input_value('#unit'),p.input_value('#w'),p.input_value('#h'),bounds()]
        p.click('#redo');ready();assert math.isclose(float(p.input_value('#w')),6.875);check_ratio(.6875)
        p.click('#startCrop');target('1',100,150);check_ratio(2/3);p.click('#freePhysical');assert not p.is_disabled('#Left');p.fill('#Left','20');p.click('#cancelCrop');ready();check_ratio(.6875)
        p.click('#epRotate');ready();p.click('#startCrop');target('1',100,150);check_ratio(1.5);p.click('#applyCrop');ready();assert p.input_value('#unit')=='1';assert p.input_value('#w')=='100';assert math.isclose(float(p.input_value('#h')),150);assert p.evaluate('options.W===100&&options.H===150')
        with p.expect_download() as dl:p.click('#saveProject')
        doc=json.loads(Path(dl.value.path()).read_text());assert doc['values']['w']=='100' and doc['values']['unit']=='1'
        assert not errs,errs;print(engine.name,'physical crop passed',flush=True);b.close()
