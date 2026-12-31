from playwright.sync_api import sync_playwright
from PIL import Image, ImageOps
from pathlib import Path
import tempfile,io
with tempfile.TemporaryDirectory() as folder, sync_playwright() as pw:
 src=Image.new('L',(120,60))
 src.putdata([round(x*255/119) for y in range(60) for x in range(120)])
 fn=Path(folder)/'ramp.png';src.save(fn)
 for engine in [pw.chromium,pw.firefox]:
  browser=engine.launch()
  page=browser.new_page(offline=True)
  page.on('pageerror',lambda err:print(err))
  page.set_default_timeout(20000)
  page.goto(Path('index.html').resolve().as_uri())
  page.click('#all')
  def ready():page.wait_for_function("document.querySelector('#status').textContent==='Ready'")
  downloaded=set()
  def get(k='png'):
   ready()
   # Verify a real download for each format. Subsequent tests inspect the
   # exact newly generated download blob; browsers may throttle repeated
   # automatic downloads while testing many surfaces in quick succession.
   if k not in downloaded:
    with page.expect_download(timeout=20000) as d:page.click('#'+k)
    downloaded.add(k)
    return Image.open(io.BytesIO(d.value.path().read_bytes())).convert('L')
   previous=page.locator('#saveAgain').get_attribute('href')
   page.click('#'+k)
   page.wait_for_function("""previous=>{
     const link=document.getElementById('saveAgain')
     return link.getAttribute('href')!==previous &&
       document.getElementById('job').textContent.startsWith('Download requested')
   }""",arg=previous)
   data=page.evaluate("""async()=>{
     const response=await fetch(document.getElementById('saveAgain').href)
     if(!response.ok)throw Error('Unable to inspect new download')
     return Array.from(new Uint8Array(await response.arrayBuffer()))
   }""")
   return Image.open(io.BytesIO(bytes(data))).convert('L')
  def sample():return page.evaluate("Array.from(document.querySelector('#result').getContext('2d').getImageData(0,0,1,1).data)")
  ready();page.uncheck('#wipe')
  ready();page.set_input_files('#file',fn);page.wait_for_selector('text=ramp.png')
  page.fill('#w','12');page.select_option('#mode',label='Grayscale')
  assert get().tobytes()==src.tobytes()
  page.check('#invert')
  inverted=ImageOps.invert(src).tobytes()
  assert get().tobytes()==inverted
  for i in range(1,page.locator('#material option').count()):
   page.select_option('#material',index=i)
   assert get().tobytes()==inverted
  page.select_option('#material',label='Black anodized aluminum')
  assert sample()[:3]==[28,32,35],sample()
  page.check('#rawCheck');assert sample()[:3]==[255]*3
  page.uncheck('#rawCheck')
  page.fill('#spread','87');assert get('bmp').tobytes()==inverted
  outputs=set()
  for i in [0,1,2,3,4,5,7,8,9]:
   page.select_option('#mode',index=i)
   pic=get()
   assert pic.getpixel((0,0))==255 and pic.getpixel((119,0))==0
   outputs.add(pic.tobytes())
  assert len(outputs)==9
  page.select_option('#mode',label='Threshold');rev=get()
  page.uncheck('#invert');assert get().tobytes()==ImageOps.invert(rev).tobytes()
  page.set_viewport_size({'width':360,'height':800})
  page.select_option('#material',label='Custom colors')
  assert page.evaluate('document.documentElement.scrollWidth')<=360
  print(engine.name,'passed')
  browser.close()
