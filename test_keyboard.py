"""Native keyboard path, using a real same-origin Hub-shaped parent and real game."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from os import getenv
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright


class Fixture(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.split('?')[0] in ('/switch/', '/switch/index.html', '/other/'):
            duplicate = '&hubKeyboard=1' if 'duplicate' in self.path else ''
            flag = '' if 'noFlag' in self.path else '?hubKeyboard=1'+duplicate
            body = f"""<!doctype html><html lang="en"><style>html,body{{margin:0}}iframe{{display:block;width:100%;height:calc(100vh - 48px);border:0}}</style>
<button id="before">Before game</button><iframe title="Oh No, Pipes!" src="/index.html{flag}"></iframe><button id="after">Back to Hub</button>
<script>window.addEventListener('message',e=>{{const f=document.querySelector('iframe');if(e.origin===location.origin&&e.source===f?.contentWindow&&e.data?.action==='focusBackButton'){{f.remove();document.querySelector('#after').focus()}}}})</script></html>""".encode()
            self.send_response(200)
            self.send_header('Content-Type', 'text/html')
            self.end_headers()
            self.wfile.write(body)
        else:
            super().do_GET()

    def log_message(self, *_):
        pass


server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Fixture, directory=Path(__file__).parent))
Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}'

try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=getenv('CHROME_BIN'), args=['--disable-webgl'])
        page = browser.new_page(viewport={'width': 1024, 'height': 768})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(url+'/switch/')
        frame = page.frames[1]
        ev = frame.evaluate
        assert ev('window.pipesKeyboardNavigation===true')
        assert ev("document.documentElement.hasAttribute('data-scan-exclude')")
        assert not frame.locator('#next').is_visible()
        assert not frame.locator('#choice').is_visible()
        ev("speech.updateSettings({ttsEnabled:false});scan.setAutoScan(true)")
        # Focus arrives from the parent naturally; no scanner timer changes focus.
        page.locator('#before').focus()
        page.keyboard.press('Tab')
        assert ev("document.activeElement.textContent==='How to play'")
        page.keyboard.press('Tab')
        assert ev("document.activeElement.textContent==='Start game'")
        page.keyboard.press('Shift+Tab')
        assert ev("document.activeElement.textContent==='How to play'")
        page.wait_for_timeout(2300)
        assert ev("document.activeElement.textContent==='How to play' && !controller.getState().parked")

        def focus(target):
            # Reach an action by using only normal tabbing and real page buttons.
            for _ in range(80):
                active = ev("document.activeElement?.dataset.pipesChoice")
                active_text = ev("document.activeElement?.textContent")
                if active and active_text.startswith(target):
                    return
                desired = ev("(s)=>items.findIndex(a=>a.label.startsWith(s))", target)
                assert desired >= 0, (target, ev("[mode,items.map(a=>a.label)]"), errors)
                visible = ev("Array.from(document.querySelectorAll('#keyboardActions button')).map(b=>b.dataset.pipesChoice)")
                first = ev("(id)=>items.findIndex(a=>a.id===id)", visible[0])
                nav = 'keyboardPrevious' if desired < first else 'keyboardNext' if desired >= first+len(visible) else None
                if nav and ev("document.activeElement.id") == nav:
                    page.keyboard.press('Enter')
                else:
                    page.keyboard.press('Tab')
            raise AssertionError((target, ev("[mode,index,document.activeElement.outerHTML]"), errors))

        def choose(target, key='Enter'):
            focus(target)
            page.keyboard.press(key)
            assert not errors, errors

        choose('How to play', 'Space')
        for row, col in [(2,2), (2,3), (3,3)]:
            choose(f'Row {row}')
            choose(f'Place · Col {col}', 'Space')
        assert ev("mode==='practiceDone' && demo.wet.length===3")
        choose('Start game')
        first = ev('level(round,seed+round*7919).witness[0]')
        y,x = divmod(first, 7)
        choose(f'Row {y+1}')
        choose(f'Place · Col {x+1}')
        assert ev('b.used===1')
        choose('Undo placement')
        assert ev('b.used===0')
        choose('Inspect board')
        choose('Inspect rows')
        choose('Row 1')
        choose('Column 1')
        assert ev("mode==='readDetail' && detail.text.length>0")
        choose('Return to game')
        choose('Pause')
        choose('Options')
        assert ev("!items.some(a=>a.label.startsWith('Auto Scan')) && scan.getSettings().autoScan")
        choose('Back')
        choose('Continue')
        assert ev("mode==='row' && b.used===0")
        for i in ev('level(round,seed+round*7919).witness'):
            y,x=divmod(i,7)
            choose(f'Row {y+1}')
            choose(f'Place · Col {x+1}')
        choose('Run water…')
        choose('Run water now', 'Space')
        frame.wait_for_function("mode==='result' && cleared(b)", timeout=12000)
        choose('Next round')
        while ev("mode==='specialIntro'"):
            choose('Continue')
        assert ev("round===1 && mode==='row'")
        # All exposed play controls remain on-screen and at least 24 CSS px.
        for width,height in [(1024,768),(390,844),(740,410)]:
            page.set_viewport_size({'width':width,'height':height})
            page.wait_for_timeout(100)
            for button in frame.locator('#keyboardControls button:visible').all():
                rect=button.bounding_box()
                assert rect and rect['width']>=24 and rect['height']>=24
                assert rect['x']>=0 and rect['y']>=0 and rect['x']+rect['width']<=width+1 and rect['y']+rect['height']<=height+1, (width,height,button.inner_text(),rect)
        page.set_viewport_size({'width':1024,'height':768})
        choose('Pause')
        choose('Exit game…')
        focus('Exit to Hub')
        page.keyboard.press('Enter')
        page.wait_for_function("document.activeElement.id==='after'")
        for path in ['/index.html?hubKeyboard=1','/other/','/switch/?duplicate','/switch/?noFlag']:
            page.goto(url+path)
            f=page.frames[-1]
            assert f.evaluate('window.pipesKeyboardNavigation===false'), path
            assert f.locator('#next').is_visible(), path
            assert not f.locator('#keyboardControls').is_visible(), path
        assert not errors,errors
        print('Native key entry, reverse Tab, Space/Enter, practice, placement/Undo, inspection, options, completion, layout, exit focus and opt-in isolation passed')
        browser.close()
finally:
    server.shutdown()
