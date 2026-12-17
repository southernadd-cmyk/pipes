"""Large-text hub layout regression at the failing embedded viewport."""
from pathlib import Path
from os import getenv
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=getenv('CHROME_BIN'),args=['--disable-webgl'])
    page=browser.new_page(viewport={'width':1272,'height':662})
    errors=[]
    page.on('pageerror',lambda error: errors.append(str(error)))
    page.goto(Path(__file__).with_name('index.html').resolve().as_uri())
    page.evaluate("""()=>{const d=document.documentElement.dataset;
      d.hubLarge='true';d.hubContrast='true';d.hubHighlight='cyan';}""")
    def check():
        for el in page.locator('button:visible').all():
            r=el.bounding_box()
            assert r and r['x']>=-1 and r['y']>=-1 and r['x']+r['width']<=1273 and r['y']+r['height']<=663,(el.inner_text(),r)
        for name in ['next','go']:
            r=page.locator('#'+name).bounding_box()
            assert min(r['height'],r['width'])>=64,(name,r)
        assert page.evaluate('document.documentElement.scrollHeight<=innerHeight+1')
    check()
    page.evaluate("()=>{round=8;seed=44;deal();mode='row';openScreen()}")
    check()
    page.evaluate("()=>{mode='cell';row=1;openScreen();index=0;paint()}")
    check()
    page.evaluate("()=>{mode='options';openScreen()}")
    check()
    assert not errors,errors
    browser.close()
