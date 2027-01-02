"""Real switch traversal of extreme CSS viewport reflow (not browser zoom)."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from os import getenv
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

class Fixture(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/switch/':
            self.send_response(200)
            self.send_header('Content-Type','text/html')
            self.end_headers()
            self.wfile.write(b'<!doctype html><style>html,body{margin:0;overflow:hidden}iframe{width:100%;height:calc(100vh - 89px);border:0}</style><iframe src="/index.html"></iframe>')
        else:
            super().do_GET()
    def log_message(self,*_): pass

server=ThreadingHTTPServer(('127.0.0.1',0),partial(Fixture,directory=str(Path(__file__).parent)))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=getenv('CHROME_BIN'),args=['--disable-webgl','--no-sandbox'])
        for auto in (False,True):
            page=browser.new_page(viewport={'width':1280,'height':720})
            page.add_init_script(f"""localStorage.setItem('narbe-scan-settings', JSON.stringify({{autoScan:{str(auto).lower()},inputSensitivityIndex:0,scanSpeedIndex:0,waitForSpeech:false,parking:'off'}}));
localStorage.setItem('narbe-voice-settings',JSON.stringify({{ttsEnabled:false}}));""")
            page.goto(f'http://127.0.0.1:{server.server_port}/switch/')
            child=page.frames[1]
            child.locator('#menu button').first.wait_for()
            child.evaluate('window.focus()')
            def choose(label,check=True):
                expr="label=>items[index]?.label===label"
                if auto:
                    child.wait_for_function(expr,arg=label,timeout=45000)
                else:
                    for _ in range(50):
                        if child.evaluate(expr,label): break
                        page.keyboard.press('Space')
                        page.wait_for_timeout(130)
                assert child.evaluate(expr,label),label
                if check:
                    proof=child.evaluate("""()=>{
                      const a=mode==='title'?document.querySelector('#menu .active'):!document.querySelector('#panel').hidden?document.querySelector('#panel .active'):document.querySelector('#choice');
                      const e=a.getBoundingClientRect(),t=document.createRange();t.selectNodeContents(a);
                      const lines=[...t.getClientRects()].filter(r=>r.width&&r.height);
                      const visible=e.y>=-1&&e.bottom<=innerHeight+1&&e.x>=0&&e.right<=innerWidth+1;
                      const hit=document.elementFromPoint(e.x+e.width/2,e.y+e.height/2);
                      return {visible,hit:a.contains(hit)||a===hit,text:lines.every(r=>r.left>=e.left-1&&r.right<=e.right+1&&r.top>=e.top-1&&r.bottom<=e.bottom+1),width:document.documentElement.scrollWidth,viewport:innerWidth,board:document.querySelector('article').getBoundingClientRect().height};
                    }""")
                    
                    assert proof['visible'] and proof['hit'] and proof['text'] and proof['width']<=proof['viewport']+1 and proof['board']>=100,(label,proof,auto)
                page.keyboard.press('Enter');page.wait_for_timeout(150)
            choose('Start game',False)
            page.set_viewport_size({'width':320,'height':256})
            child.evaluate("document.documentElement.dataset.hubLarge='true'")
            choose('Row 1')
            used=child.evaluate('b.used')
            choose('Place · Col 1')
            assert child.evaluate('b.used')==used+1
            choose('Board controls')
            choose('Pause')
            choose('Continue')
            assert child.evaluate("mode==='row'")
            print('Extreme-viewport actual placement and Pause/Continue focus passed', 'one switch' if auto else 'two switch')
            page.close()
        browser.close()
finally:
    server.shutdown()
    server.server_close()
