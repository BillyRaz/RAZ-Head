from playwright.sync_api import sync_playwright
from pathlib import Path
import json
with sync_playwright() as pw:
 b=pw.chromium.launch()
 p=b.new_page()
 p.set_default_timeout(3500)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(Path('index.html').resolve().as_uri())
 photo=p.locator('canvas').first.screenshot()
 for tab in ['ref','base']:
  p.click('#'+tab)
  for i in range(3):
   p.locator('article input').nth(i).set_input_files(dict(name='test.png',mimeType='image/png',buffer=photo))
   p.locator('article span').nth(i).get_by_text('1 ·').wait_for()
   points=[(300,300),(500,300),(400,700),(340,450),(460,450),(310,530),(490,530),(220,590),(580,590)] if i==1 else [(300,300),(420,700),(500 if tab=='ref' else 480,460),(450,650)]
   c=p.locator('canvas').nth(i)
   for x,y in points:
    r=c.bounding_box()
    p.mouse.click(r['x']+x*r['width']/800,r['y']+y*r['height']/1000)
 print(p.inner_text('#status'),p.inner_text('#results'))
 p.locator('#face').set_input_files(dict(name='base.face.json',mimeType='application/json',buffer=b'{"version":1,"name":"A","head":{"preset":"neutral","values":{}}}'))
 with p.expect_download() as d:p.click('#save')
 data=json.loads(d.value.path().read_text())
 assert data['head']['values']['noseDepth']==10 and not errors,errors
 p.set_viewport_size({'width':375,'height':840})
 assert p.evaluate('document.body.scrollWidth<=innerWidth')
 b.close()
