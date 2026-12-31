"""Exercise the public release checker without contacting GitHub or sending project data."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json

URL='https://api.github.com/repos/derrabe1980/EmberPixel-Community/releases/latest'
BASE='https://github.com/derrabe1980/EmberPixel-Community'
CURRENT=Path('VERSION').read_text(encoding='utf-8').strip()
HTML=Path('index.html').resolve().as_uri()

with sync_playwright() as pw:
    for engine in (pw.chromium,pw.firefox):
        browser=engine.launch()
        p=browser.new_page(viewport={'width':1400,'height':900})
        p.set_default_timeout(15000)
        errors=[]; requests=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        hostile='## New features\n- Safer material preview\n<img src="https://evil.invalid/pixel" onerror="window.injected=true">'
        reply={'tag_name':'v2.33.10','draft':False,'prerelease':False,'body':hostile,'html_url':'https://evil.invalid/redirect'}
        code=[200]
        def intercept(route):
            request=route.request
            requests.append((request.url,request.method,request.post_data,request.headers))
            assert request.url==URL,request.url
            route.fulfill(status=code[0],content_type='application/json',headers={'access-control-allow-origin':'*'},body=json.dumps(reply))
        p.route('https://**/*',intercept)
        p.goto(HTML)
        p.wait_for_selector('#updateDialog[open]')
        assert p.locator('#updateInstalled').inner_text()==CURRENT
        assert p.locator('#updateLatest').inner_text()=='2.33.10'
        assert p.locator('#updateNotes').inner_text()==hostile
        assert p.locator('#updateNotes img').count()==0
        assert p.locator('#updateDownload').get_attribute('href')==BASE+'/archive/refs/tags/v2.33.10.zip'
        assert p.locator('#updateReleasePage').get_attribute('href')==BASE+'/releases/tag/v2.33.10'
        assert p.locator('#updateChangelog').get_attribute('href')==BASE+'/blob/v2.33.10/CHANGELOG.md'
        assert len(requests)==1 and requests[0][1:3]==('GET',None)
        assert 'cookie' not in requests[0][3] and 'authorization' not in requests[0][3] and 'referer' not in requests[0][3]
        p.uncheck('#autoUpdateCheck');p.click('#closeUpdates')
        p.reload();p.wait_for_selector('text=Automatic checks are off.',state='attached')
        assert len(requests)==1 and not p.locator('#updateDialog').evaluate('e=>e.open')
        reply['tag_name']='v'+CURRENT
        p.click('#checkUpdates');p.wait_for_selector('text=You are up to date.')
        assert p.locator('#updateDownload').is_hidden() and len(requests)==2
        for invalid in ['v2.33.10/../../evil','v2.33.10-beta','v999999999.0.0']:
            reply['tag_name']=invalid;p.click('#refreshUpdates');p.wait_for_selector('text=Could not check for updates.')
            assert p.locator('#updateDownload').is_hidden() and p.locator('#updateDownload').get_attribute('href') is None
        reply['tag_name']='v2.99.0';reply['prerelease']=True;p.click('#refreshUpdates');p.wait_for_selector('text=Could not check for updates.')
        assert p.locator('#updateDownload').is_hidden()
        reply['prerelease']=False;reply['draft']=True;p.click('#refreshUpdates');p.wait_for_selector('text=Could not check for updates.')
        assert p.locator('#updateDownload').is_hidden()
        code[0]=403;p.click('#refreshUpdates');p.wait_for_selector('text=Could not check for updates.')
        assert p.locator('#updateDownload').is_hidden()
        p.click('#closeUpdates');p.wait_for_function("document.querySelector('#status').textContent==='Ready'")
        assert not errors,errors
        p.close()
        # A truly offline load must neither contact the update endpoint nor block rendering.
        offline=browser.new_page(offline=True)
        external=[]
        offline.on('request',lambda r:external.append(r.url) if r.url.startswith('https:') else None)
        offline.goto(HTML);offline.wait_for_function("document.querySelector('#status').textContent==='Ready'")
        assert not external,external
        offline.click('#checkUpdates');offline.wait_for_selector('text=Offline — you can keep working')
        assert offline.locator('#updateDownload').is_hidden()
        browser.close()
        print(engine.name,'update checker: version comparison, opt-out, safe notes, fixed GET, error and offline checks passed')
