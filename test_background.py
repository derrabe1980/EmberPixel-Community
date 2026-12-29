from pathlib import Path
from PIL import Image,ImageDraw
from playwright.sync_api import sync_playwright
import tempfile

with tempfile.TemporaryDirectory() as folder,sync_playwright() as pw:
    f=Path(folder)/'background-test.png'
    im=Image.new('RGB',(400,300),'#ded4c4');d=ImageDraw.Draw(im)
    d.ellipse((95,35,305,265),fill='#284566');d.ellipse((145,85,255,180),fill='#709bb8')
    im.save(f)
    for engine in (pw.chromium,pw.firefox):
        b=engine.launch();p=b.new_page(offline=True,viewport={'width':1500,'height':1000},accept_downloads=True)
        errors=[];p.on('pageerror',lambda error:errors.append(str(error)));p.on('dialog',lambda d:d.accept())
        p.set_default_timeout(20000)
        p.goto(Path('index.html').resolve().as_uri())
        def ready():p.wait_for_function("document.querySelector('#status').textContent==='Ready'")
        def open_eraser():
            ready();p.click('#openBackground');assert p.is_visible('#autoBackground');assert p.locator('#tool').evaluate('(el)=>el.selectedIndex')==2
        def mask(x,y):return p.evaluate('([x,y])=>$("mask").getContext("2d").getImageData(x,y,1,1).data[3]',[x,y])
        def export():
            ready();p.evaluate("showStep(4)");ready()
            with p.expect_download() as dl:p.click('#png')
            img=Image.open(dl.value.path()).convert('L');p.evaluate('showStep(1)');return img
        ready();p.set_input_files('#file',f);p.wait_for_selector('text=background-test.png');ready()
        p.fill('#w','40');p.fill('#dpi','254');p.evaluate("$('mode').value='Grayscale';schedule()")
        open_eraser();p.click('#autoBackground');assert mask(5,5)==255 and mask(200,150)==0
        assert p.evaluate('strokes.length')==1
        p.click('#autoBackground');assert p.evaluate('strokes.length')==1
        for mode in ['white','black','transparent','overlay']:
            p.select_option('#maskView',mode);assert p.is_visible('#cutout')==(mode!='overlay')
        if engine.name=='chromium':
            p.screenshot(path='docs/screenshots/05c-background-eraser.jpg',quality=90)
            p.select_option('#maskView','white');p.screenshot(path='docs/screenshots/05d-background-cutout.jpg',quality=90)
        p.click('#cancelCrop');assert mask(5,5)==0
        open_eraser();p.click('#autoBackground');p.click('#applyCrop');ready()
        out=export();assert out.size==(400,300),out.size;assert out.getpixel((5,5))==255 and out.getpixel((200,150))<200
        p.evaluate("$('invert').checked=true;schedule()")
        out=export();assert out.getpixel((5,5))==255 and out.getpixel((200,150))<255
        p.evaluate("$('invert').checked=false;schedule()")
        open_eraser();p.select_option('#tool',index=4)
        p.locator('#editor').click(position={'x':15,'y':15});assert p.evaluate('strokes.length')==2
        p.click('#cancelCrop');assert p.evaluate('strokes.length')==1
        open_eraser();p.click('#trimSubject');assert float(p.input_value('#Left'))>10;assert float(p.input_value('#Top'))>5
        p.click('#applyCrop');ready();assert p.evaluate('val("Left")')>10
        p.click('#undo');ready();assert p.evaluate('val("Left")')==0
        with p.expect_download() as dl:p.click('#saveProject')
        file=dl.value.path();p.set_input_files('#loadProject',file);p.wait_for_function("document.querySelector('#projectStatus').textContent.startsWith('Project restored')");ready()
        assert mask(5,5)==255;assert mask(200,150)==0
        open_eraser();p.click('#clearMask');assert mask(5,5)==0;p.click('#cancelCrop');assert mask(5,5)==255
        assert not errors,errors
        print(engine.name,'background eraser passed',flush=True);b.close()

