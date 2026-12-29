from playwright.sync_api import sync_playwright
from pathlib import Path
from PIL import Image,ImageDraw
import tempfile,zipfile,csv,io,base64
with sync_playwright() as pw,tempfile.TemporaryDirectory() as tmp:
    f=Path(tmp)/'square.png'
    im=Image.new('L',(300,300),255)
    ImageDraw.Draw(im).rectangle((60,60,240,240),fill=0)
    im.save(f)
    for engine in [pw.chromium,pw.firefox]:
        b=engine.launch()
        p=b.new_page(offline=True,viewport=dict(width=1500,height=980))
        p.set_default_timeout(12000)
        errors=[]
        p.on('pageerror',lambda e: (errors.append(e),print(e)))
        p.goto(Path('index.html').resolve().as_uri())
        p.click('#all')
        def ready():p.wait_for_function("document.querySelector('#status').textContent==='Ready'")
        def get(k='png'):
            ready()
            with p.expect_download() as d:
                p.click('#'+k)
            return d.value.path()
        def pic():return Image.open(get()).convert('L')
        def canvas(k):
            data=p.eval_on_selector('#'+k,"el=>el.toDataURL().split(',')[1]")
            return Image.open(io.BytesIO(base64.b64decode(data))).convert('L')
        ready()
        p.fill('#w','101.3')
        p.fill('#Shadowso','35')
        p.fill('#Highlightso','-25')
        p.fill('#Textureo','32')
        p.fill('#Clarityo','40')
        p.select_option('#mode',label='Blue Noise')
        first=pic()
        assert first.width==1020, first.size
        assert first.getextrema()==(0,255)
        p.click('#presets summary')
        preset=get('savePreset')
        p.select_option('#mode',label='Adaptive')
        ref=pic()
        assert ref.tobytes()!=first.tobytes()
        p.click('#undo');assert p.input_value('#mode')=='Blue Noise'
        p.click('#redo');assert p.input_value('#mode')=='Adaptive'
        p.set_input_files('#loadPreset',preset)
        p.wait_for_function("document.querySelector('#pmsg').textContent.includes('Loaded')")
        assert pic().tobytes()==first.tobytes()
        p.select_option('#mode',label='Adaptive')
        p.click('#tiles summary')
        p.fill('#cols','3')
        with zipfile.ZipFile(get('tile')) as z:
            parts=list(csv.DictReader(io.StringIO(z.read('layout.csv').decode())))
            assert len(parts)==6
            joined=Image.new('L',ref.size)
            for row in parts:
                tile=Image.open(io.BytesIO(z.read(row['file'])))
                assert abs(tile.info['dpi'][0]-254)<1
                assert all(int(row[k])==float(row[k]) for k in ['width_mm','height_mm','x_mm','y_mm'])
                joined.paste(tile,(int(row['x_px']),int(row['y_px'])))
            assert ref.tobytes()==joined.tobytes()
        print(engine.name,'presets and tiles passed')
        p.check('#wipe')
        assert canvas('result').tobytes()!=ref.tobytes()
        p.uncheck('#wipe')
        p.click('#full');p.wait_for_selector('#proof.expanded')
        p.click('#full')
        p.select_option('#mag','1')
        p.locator('#result').hover()
        p.wait_for_function("document.querySelector('#lmsg').textContent.startsWith('Raw export')")
        x,y=map(int,p.inner_text('#lmsg').split('pixel ')[1].split(', '))
        assert canvas('lens').tobytes()==ref.crop((x-90,y-90,x+90,y+90)).tobytes()
        p.select_option('#mag','0')
        p.set_input_files('#file',f);p.wait_for_selector('text=square.png')
        p.fill('#w','30');p.select_option('#mode',label='Threshold')
        p.click('#startCrop');p.select_option('#tool',index=2);ready()
        p.locator('#editor').click(position=dict(x=8,y=8))
        p.click('#applyCrop');p.check('#invert');assert pic().getextrema()==(255,255)
        p.uncheck('#invert');assert pic().getpixel((150,150))==0
        p.click('#startCrop');p.select_option('#tool',index=3)
        p.locator('#editor').click()
        p.click('#applyCrop');assert pic().getpixel((150,150))==255
        p.click('#startCrop');p.select_option('#tool',index=4);p.locator('#editor').click()
        p.click('#applyCrop');assert pic().getpixel((150,150))==0
        p.click('#startCrop');p.select_option('#tool',index=1);p.locator('#editor').scroll_into_view_if_needed()
        box=p.locator('#editor').bounding_box()
        for i,(u,v) in enumerate([(.3,.3),(.7,.3),(.7,.7),(.3,.7),(.3,.3)]):
            p.mouse.move(box['x']+u*box['width'],box['y']+v*box['height'])
            if not i:p.mouse.down()
        p.mouse.up()
        p.click('#applyCrop');out=pic();assert out.getpixel((75,150))==255 and out.getpixel((150,150))==0
        p.click('#startCrop');p.select_option('#tool',index=3);p.click('#clearMask');p.click('#applyCrop');p.click('#addText');p.select_option('#shade','white')
        flat=pic();p.fill('#arc','130');assert pic().tobytes()!=flat.tobytes()
        assert not errors,errors
        print(engine.name,'loupe, masking and text passed')
        b.close()
