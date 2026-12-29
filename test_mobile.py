from playwright.sync_api import sync_playwright
from pathlib import Path
from PIL import Image
import io
with sync_playwright() as pw:
 for engine in [pw.chromium,pw.firefox]:
  b=engine.launch(env=dict(__import__('os').environ))
  for width in [360,390]:
   p=b.new_page(viewport=dict(width=width,height=810),has_touch=True,is_mobile=engine.name=='chromium',offline=True)
   p.set_default_timeout(6000);p.on("pageerror",lambda e:print(e))
   p.goto(Path("index.html").resolve().as_uri())
   p.click('#all')
   for key,value in [('Gamma','1.27'),('Sharpen','0.37'),('Brightness','-12'),('Contrast','14'),('Black','20'),('White','201')]:
    field=p.locator('#'+key+'o')
    field.fill(value)
    field.press('Enter')
    assert p.input_value('#'+key)==value
   p.press('#Gamma','ArrowRight')
   assert p.input_value('#Gammao')=='1.28'
   p.fill('#Brightnesso','120')
   p.press('#Brightnesso','Enter')
   assert p.input_value('#Brightnesso')=='100'
   p.select_option('#mode',label='Threshold')
   p.fill('#cuto','145')
   assert p.input_value('#cut')=='145'
   p.click('text=Reset tone')
   assert p.input_value('#Gammao')=='1' and p.input_value('#cuto')=='128'
   for i in range(2):
    with p.expect_file_chooser() as fc:p.locator('header .pick:has(#file)').tap()
    fc.value.set_files("Check-31x53mm.png")
    p.wait_for_function("nameTag.textContent.includes('Check') && document.querySelector('#status').textContent==='Ready'")
   p.fill('#w','31');p.wait_for_function("document.querySelector('#status').textContent==='Ready'")
   p.tap('[data-step="4"]')
   with p.expect_download() as d:p.tap('#png')
   assert Image.open(d.value.path()).size==(310,530)
   assert d.value.suggested_filename=='EmberPixel_31x53mm_254dpi.png'
   p.fill('#filename','Lion: test.png')
   for kind,suffix in [('png','.png'),('bmp','.bmp'),('vector','_paths.svg'),('svg','_image.svg')]:
    with p.expect_download() as named:p.tap('#'+kind)
    assert named.value.suggested_filename=='Lion_ test'+suffix, named.value.suggested_filename
   p.fill('#filename','')
   assert 'EmberPixel_31x53mm_254dpi.png' in p.inner_text('#namePreview')
   p.tap('[data-step="1"]')
   with p.expect_file_chooser() as layer:p.locator('aside .pick:has(#addPic)').tap()
   layer.value.set_files('Check-31x53mm.png')
   p.wait_for_selector('#stack')
   p.tap('#addText')
   assert p.locator('#stack option').count()==2
   p.wait_for_function("document.querySelector('#status').textContent==='Ready'")
   p.check('#wipe')
   print(engine.name,width,p.evaluate('document.documentElement.scrollWidth'))
   assert p.evaluate('document.documentElement.scrollWidth')<=width
   p.close()
  b.close()
