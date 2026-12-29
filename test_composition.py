from playwright.sync_api import sync_playwright
from PIL import Image
from pathlib import Path
import io,base64,tempfile
with tempfile.TemporaryDirectory() as root,sync_playwright() as pw:
 base=Path(root)/'base.png';logo=Path(root)/'logo.png'
 Image.new('L',(400,300),255).save(base);Image.new('L',(40,40),0).save(logo)
 for engine in [pw.chromium,pw.firefox]:
  b=engine.launch();p=b.new_page(offline=True,viewport={'width':1360,'height':900});p.set_default_timeout(9000);p.on('pageerror',lambda e:print(e))
  p.goto(Path('index.html').resolve().as_uri())
  p.click('#all')
  def ready():p.wait_for_function("document.querySelector('#status').textContent==='Ready'")
  def export(k='png'):
   ready()
   with p.expect_download() as d:p.click('#'+k)
   return Image.open(d.value.path()).convert('L')
  ready();p.set_input_files('#file',base);p.wait_for_selector('text=base.png');p.fill('#w','80');p.click('#startCrop');p.check('#circle');p.click('#applyCrop');p.check('#invert')
  pic=export();assert pic.size==(800,600) and pic.getpixel((0,0))==255 and pic.getpixel((400,300))==0 and pic.getpixel((99,300))==255
  p.uncheck('#invert');p.click('#addText');p.fill('#words','EmberPixel');p.fill('#sizeL','30')
  orig=export();assert orig.getextrema()==(0,255)
  p.set_input_files('#addPic',logo);p.wait_for_function("document.querySelector('#stack').options.length==2")
  assert export().getpixel((400,300))==0
  p.uncheck('#visible');assert export().tobytes()==orig.tobytes()
  p.check('#visible');p.fill('#opacity','50');p.click('#lower');p.fill('#turn','20')
  p.check('#place');ready();p.locator('#result').scroll_into_view_if_needed();box=p.locator('#result').bounding_box()
  p.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2);p.mouse.down();p.mouse.move(box['x']+box['width']*.6,box['y']+box['height']/2);p.mouse.up()
  assert float(p.input_value('#posX'))>50
  p.select_option('#mode',index=3);p.fill('#dpi','508');assert export('bmp').tobytes()==export().tobytes()
  p.click('#remove');assert p.locator('#stack option').count()==1
  print(engine.name,'composition passed')
  b.close()
