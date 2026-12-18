"""Large-text hub layout regression at the failing embedded viewport."""
from pathlib import Path
from os import getenv
from playwright.sync_api import sync_playwright
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from threading import Thread

class HubFrameHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path=='/switch/':
            self.send_response(200)
            self.send_header('Content-Type','text/html')
            self.end_headers()
            self.wfile.write(b'<!doctype html><style>html,body{margin:0;width:100%;height:100%;overflow:hidden}iframe{display:block;width:100%;height:100%;border:0}</style><iframe src="/index.html"></iframe>')
        else:
            super().do_GET()

server=ThreadingHTTPServer(('127.0.0.1',0),partial(HubFrameHandler,directory=str(Path(__file__).resolve().parent)))
Thread(target=server.serve_forever,daemon=True).start()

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

    # The 640×360 outer hub has a 632×310 iframe. Exercise both display
    # preference states and verify that Space and Enter remain actionable.
    for width,height in [(632,310),(632,304),(640,360)]:
        for large in [False,True]:
            compact=browser.new_page(viewport={'width':width,'height':height})
            compact.goto(f'http://127.0.0.1:{server.server_port}/switch/')
            frame=compact.frame_locator('iframe')
            frame.locator('#menu button').first.wait_for(state='visible')
            child=compact.frames[1]
            child.evaluate("""large=>{const d=document.documentElement.dataset;
              d.hubLarge=String(large);d.hubContrast=String(large);d.hubHighlight='cyan';}""",large)
            child.evaluate('document.fonts.ready')
            result=child.evaluate("""()=>({
              viewport:[innerWidth,innerHeight],
              scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],
              controls:[...document.querySelectorAll('#menu button,footer button:not([hidden])')].map(b=>{
                const r=b.getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
                const range=document.createRange();range.selectNodeContents(b);
                const text=range.getBoundingClientRect();
                return {name:b.innerText,rect:[r.x,r.y,r.width,r.height],
                  fits:r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,
                  hit:!!hit&&(b===hit||b.contains(hit)),target:r.width>=44&&r.height>=44,
                  textFits:text.left>=r.left-1&&text.top>=r.top-1&&text.right<=r.right+1&&text.bottom<=r.bottom+1};
              })
            })""")
            assert any('Exit game' in c['name'] for c in result['controls']),(width,height,large,result)
            assert len(result['controls'])>=7,(width,height,large,result)
            assert all(c['fits'] and c['hit'] and c['target'] and c['textFits'] for c in result['controls']),(width,height,large,result)
            assert result['scroll'][0]<=width+1 and result['scroll'][1]<=height+1,(width,height,large,result)
            compact.close()
    browser.close()
server.shutdown()
server.server_close()
