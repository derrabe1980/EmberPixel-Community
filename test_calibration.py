from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
import tempfile,sys

# Optional argument is a previous standalone release for a side-by-side check.
with tempfile.TemporaryDirectory() as folder, sync_playwright() as pw:
    folder=Path(folder)
    source=folder/'tone-chart.png'
    im=Image.new('L',(980,1000))
    def shade(x,y):
        if y<750:return [12,54,94,151,220,255,28][x//140]
        return 28 if x%8<4 else 61
    im.putdata([shade(x,y) for y in range(1000) for x in range(980)])
    im.save(source)
    for engine in (pw.firefox,pw.chromium):
        b=engine.launch()
        p=b.new_page(offline=True,viewport=dict(width=1440,height=900))
        errors=[]
        p.on('pageerror',lambda e:(errors.append(str(e)),print(e)))
        p.set_default_timeout(14000)
        def ready():p.wait_for_function("document.getElementById('status').textContent==='Ready'")
        def download(selector):
            ready()
            with p.expect_download() as d:p.click(selector)
            return Image.open(d.value.path())
        def gamma():
            return float(p.locator('#recList tr').filter(has_text='Gamma').locator('td').nth(2).text_content())
        def run(file):
            p.goto(Path(file).resolve().as_uri())
            ready()
            p.set_input_files('#file',source)
            p.wait_for_selector('text=tone-chart.png')
            p.fill('#w','98')
            ready()
            p.click('[data-step="2"]')
            p.select_option('#material',label='Basswood')
            p.select_option('#artStyle','detail')
            p.click('#next')
            p.click('#applyAdvice')
            ready()
            assert p.input_value('#mode')=='Stucki'
            compression=int(p.input_value('#compress'))
            p.click('[data-step="4"]')
            out=download('#png')
            assert out.size==(980,1000) and out.info['dpi']==(254,254)
            def coverage(region):return region.histogram()[0]*100/(region.width*region.height)
            patches=[coverage(out.crop((140*i+10,10,140*i+130,740))) for i in range(6)]
            assert patches[-1]==0
            lines=out.crop((0,770,976,990)).tobytes()
            fine=sum(lines[i::8].count(0)*(1 if i<4 else -1) for i in range(8))*200/len(lines)
            result=[patches[0]-patches[1],patches[2]-patches[3],fine]
            print(engine.name,Path(file).name,'compression',compression,'coverage gaps',*[round(x,2) for x in result])
            return result,compression,out.tobytes()
        if len(sys.argv)>1:old,old_comp,_=run(sys.argv[1])
        result,comp,raw=run('index.html')
        if len(sys.argv)>1:
            assert comp<old_comp and all(a>b for a,b in zip(result,old))
        assert comp<=5 and min(result)>8
        p.click('[data-step="2"]')
        p.click('#calibrate summary')
        strip=download('#makeStrip')
        assert strip.size==(880,100) and strip.info['dpi']==(254,254)
        for i in range(11):
            region=strip.crop((80*i+10,15,80*i+70,85))
            assert abs(region.histogram()[0]/4200-i/10)<.025
        original=gamma()
        p.uncheck('#wipe')
        def proof():return p.locator('#result').evaluate('e=>e.toDataURL()')
        default=proof()
        photo=folder/'sample.png'
        def upload(img):
            img.save(photo)
            p.set_input_files('#stripPhoto',photo)
        chart=Image.new('L',strip.size)
        chart.putdata([round(240-135*(x//80/10)**.37) for x in range(880)]*100)
        upload(chart)
        p.wait_for_function("document.querySelector('#profileState').textContent.includes('active')")
        assert proof()!=default and gamma()>original
        adjusted=gamma()
        upload(chart.transpose(Image.Transpose.FLIP_LEFT_RIGHT))
        p.wait_for_function("document.querySelector('#stripMsg').textContent.includes('unchanged')")
        assert gamma()==adjusted
        p.click('[data-step="4"]')
        assert download('#png').tobytes()==raw
        p.click('[data-step="3"]')
        p.click('#applyAdvice')
        ready()
        assert float(p.input_value('#Gamma'))==adjusted
        p.click('#undo')
        ready()
        assert float(p.input_value('#Gamma'))==original
        p.click('[data-step="1"]')
        p.fill('#dpi','300')
        ready()
        assert 'paused' in p.text_content('#profileState')
        p.fill('#dpi','254')
        ready()
        p.click('[data-step="2"]')
        p.click('#forgetStrip')
        assert gamma()==original and proof()==default
        assert not errors,errors
        print(engine.name,'calibration passed')
        b.close()
