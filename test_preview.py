from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
 for engine in [pw.chromium,pw.firefox]:
  b=engine.launch()
  p=b.new_page(offline=True)
  p.set_default_timeout(9000)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  for width,height in [(1366,768),(1024,650),(1920,1080),(900,680)]:
   p.set_viewport_size(dict(width=width,height=height))
   p.goto(Path('index.html').resolve().as_uri())
   p.click('#all')
   def ready():p.wait_for_function("document.querySelector('#status').textContent==='Ready'")
   ready()
   assert p.title().startswith('EmberPixel') and p.locator('#brand').evaluate('e=>e.naturalWidth>0')
   assert p.is_visible('#split') and p.is_visible('#divider')
   if width==1366:p.screenshot(path='/tmp/launch'+engine.name+'.png')
   assert p.evaluate('document.documentElement.scrollWidth')<=width
   box=p.locator('#divider b').bounding_box()
   x,y=box['x']+18,box['y']+18
   p.mouse.move(x,y);p.mouse.down();p.mouse.move(x-60,y,steps=5);p.mouse.up()
   assert 0<int(p.input_value('#split'))<50,(width,box,p.input_value('#split'))
   p.locator('#Texture').evaluate("el=>el.scrollIntoView({block:'center'})")
   p.wait_for_timeout(100)
   before=p.locator('#result').evaluate('e=>e.toDataURL()')
   p.press('#Texture','End')
   assert p.is_visible('#result')
   ready()
   assert before!=p.locator('#result').evaluate('e=>e.toDataURL()')
   if width==1366:p.screenshot(path='/tmp/texture'+engine.name+'.png')
   for selector in ['#Texture','#addText']:
    p.locator(selector).evaluate("el=>el.scrollIntoView({block:'center'})")
    pos=p.locator('#stage').bounding_box()
    assert pos['y']>=0 and pos['y']+pos['height']<=height,(width,pos)
   p.press('#split','Home')
   assert p.input_value('#split')=='0'
   p.press('#split','End')
   assert p.input_value('#split')=='100'
   p.uncheck('#wipe');assert not p.is_visible('#divider')
   assert not errors,errors
   print(engine.name,width,'passed')
  b.close()
