from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
import tempfile, zipfile, json, io

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
 for engine in (pw.firefox,pw.chromium):
    b=engine.launch()
    p=b.new_page(offline=True)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.set_default_timeout(16000)
    p.goto(Path('index.html').resolve().as_uri())
    p.click('#openStudio')
    p.click('[data-tool=compare]')
    p.select_option("#rangeDesign","standard")
    p.fill('#rMin','200')
    p.fill('#rMax','201')
    assert p.is_disabled('#rangeZip')
    p.fill('#rMax','300')
    p.fill('#rCount','3')
    with p.expect_download() as dl:p.click('#rangeZip')
    with zipfile.ZipFile(dl.value.path()) as z:
        assert z.testzip() is None
        import csv
        layout=list(csv.DictReader(io.StringIO(z.read('layout.csv').decode())))
        assert [(int(r['width_mm']),int(r['height_mm']),int(r['y_mm'])) for r in layout]==[(100,10,0),(100,10,12),(100,10,24)]
        assert json.loads(z.read('range.json'))['fit']=='whole100x150'
        assert json.loads(z.read('range.json'))['rows']==[200,250,300]
        for i,d in enumerate([200,250,300]):
            im=Image.open(io.BytesIO(z.read(f'Row-0{i+1}-{d}dpi.png'))).convert('L')
            assert im.size==(round(100*d/25.4),round(10*d/25.4))
            assert im.crop((im.width//100,im.height//4,im.width//5,im.height*3//4)).getextrema()[0]==0
    img=Image.new('RGB',(1100,374),'white')
    draw=ImageDraw.Draw(img)
    for j,gamma in enumerate([.55,1,1.6]):
        for i in range(11):
            v=round(230-180*(i/10)**gamma)
            draw.rectangle((220+80*i,132*j,299+80*i,132*j+109),fill=(v,v,v))
    path=Path(tmp)/'sheet.png'
    img.save(path)
    p.set_input_files('#rangePhoto',path)
    p.click('#rangeRead')
    assert '250 DPI' in p.inner_text('#bestTrial'), p.inner_text('#rangeStatus')
    assert p.locator('#runs article').count()==3
    assert not errors,errors
    print(engine.name,'range passed')
    b.close()
