"""Native keyboard regression for source or published game with a same-origin test parent."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from os import getenv
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit, urlencode
import re
from time import sleep
from playwright.sync_api import sync_playwright


live = getenv('PIPES_LIVE_URL')
release = getenv('GITHUB_SHA', '') if live else ''
if live:
    # Only test the published game; all game scripts/assets come from Pages.
    assert live == 'https://southernadd-cmyk.github.io/pipes/', live
    assert not release or re.fullmatch(r'[a-f0-9]{40}', release), release
    parsed = urlsplit(live)
    url = f'{parsed.scheme}://{parsed.netloc}'
    game_path = parsed.path
else:
    game_path = '/index.html'


def game_url(flag=True, duplicate=False):
    pairs = [('hubKeyboard', '1')] if flag else []
    if duplicate:
        pairs.append(('hubKeyboard', '1'))
    if release:
        pairs.append(('release', release))
    return game_path + ('?' + urlencode(pairs) if pairs else '')


def fixture_html(path):
    source = game_url('noFlag' not in path, 'duplicate' in path).replace('&', '&amp;')
    return f"""<!doctype html><html lang="en"><style>html,body{{margin:0}}iframe{{display:block;width:100%;height:calc(100vh - 48px);border:0}}</style>
<button id="before">Before game</button><iframe title="Oh No, Pipes!" src="{source}"></iframe><button id="after">Back to Hub</button>
<script>window.addEventListener('message',e=>{{const f=document.querySelector('iframe');if(e.origin===location.origin&&e.source===f?.contentWindow&&e.data?.action==='focusBackButton'){{f.remove();document.querySelector('#after').focus()}}}})</script></html>"""


class Fixture(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.split('?')[0] in ('/switch/', '/switch/index.html', '/other/'):
            self.send_response(200)
            self.send_header('Content-Type', 'text/html')
            self.end_headers()
            self.wfile.write(fixture_html(self.path).encode())
        else:
            super().do_GET()

    def log_message(self, *_):
        pass


server = None
if not live:
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Fixture, directory=Path(__file__).parent))
    Thread(target=server.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{server.server_port}'

try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=getenv('CHROME_BIN'), args=['--disable-webgl'])
        page = browser.new_page(viewport={'width': 1024, 'height': 768}, service_workers='block')
        if live:
            # Only intercept the fixture parent paths. The iframe, manifest and
            # every game asset are fetched from the published release unchanged.
            pattern = re.compile(re.escape(url) + r'/(?:switch/(?:index\.html)?|other/)(?:\?.*)?$')
            page.route(pattern, lambda route: route.fulfill(status=200, content_type='text/html', body=fixture_html(route.request.url)))
            # Pages/CDN propagation can lag deployment briefly. Require the new
            # manifest and the exact published game.js release stamp before playing.
            query = '?' + urlencode({'release': release}) if release else ''
            for attempt in range(12):
                manifest = page.request.get(live+'hub.config.json'+query, timeout=15000, max_redirects=0)
                html = page.request.get(live+query, timeout=15000, max_redirects=0)
                if manifest.ok and html.ok and manifest.json().get('keyboardNavigation') == 1:
                    if not release or f'game.js?v={release}' in html.text():
                        break
                sleep(5)
            else:
                raise AssertionError('Published keyboard capability or release-stamped game has not appeared')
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

        def assert_reflow(checkpoint):
            # Match the Hub's text-200 probe: double the original computed
            # size of text-bearing nodes independently, not nested em values.
            # Geometry is measured in the real same-origin game iframe.
            before = page.viewport_size
            for width,height in [(1280,720),(853,480),(320,720),(320,256)]:
                page.set_viewport_size({'width':width,'height':height})
                frame.evaluate('() => new Promise(requestAnimationFrame)')
                sizes = [False,True] if width==1280 else [False]
                for enlarged in sizes:
                    if enlarged:
                        ev("""()=>{
                          window.reflowProbe=[...document.body.querySelectorAll('*')]
                            .filter(e=>e instanceof HTMLElement && e.getClientRects().length &&
                              !e.closest('[hidden],[inert]') && getComputedStyle(e).visibility==='visible' &&
                              [...e.childNodes].some(n=>n.nodeType===Node.TEXT_NODE&&n.textContent.trim()))
                            .map(e=>({e,size:parseFloat(getComputedStyle(e).fontSize),style:e.getAttribute('style')}));
                          for(const {e,size} of reflowProbe)e.style.setProperty('font-size',size*2+'px','important');
                        }""")
                    ev('() => new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
                    result=ev("""()=>{
                      const info=document.querySelector('#information'), tray=document.querySelector('#keyboardControls');
                      return {viewport:[innerWidth,innerHeight],info:[info.clientHeight,info.scrollHeight,info.tabIndex],
                        board:document.querySelector('article').getBoundingClientRect().height,
                        controls:[...tray.querySelectorAll('button:not(:disabled)')].filter(b=>b.getClientRects().length).map(b=>{
                          const r=b.getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
                          const range=document.createRange();range.selectNodeContents(b);const label=range.getBoundingClientRect();
                          return {label:b.textContent,rect:[r.x,r.y,r.width,r.height],
                            fits:r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,
                            hit:hit===b||b.contains(hit),target:r.width>=24&&r.height>=24,
                            textFits:label.left>=r.left-1&&label.right<=r.right+1&&label.top>=r.top-1&&label.bottom<=r.bottom+1};
                        })};
                    }""")
                    assert result['controls'] and all(c['fits'] and c['hit'] and c['target'] and c['textFits'] for c in result['controls']),(checkpoint,width,height,enlarged,result)
                    assert result['board']>=24 and result['info'][0]>=24,(checkpoint,width,height,enlarged,result)
                    if result['info'][1]>result['info'][0]+1:
                        assert result['info'][2]==0,(checkpoint,width,height,enlarged,result)
                    if enlarged:
                        ev("""()=>{for(const {e,style} of reflowProbe){
                          if(style===null)e.removeAttribute('style');else e.setAttribute('style',style)
                        }delete window.reflowProbe;}""")
            page.set_viewport_size(before)
            frame.evaluate('() => new Promise(requestAnimationFrame)')

        choose('How to play', 'Space')
        assert_reflow('tutorial')
        for row, col in [(2,2), (2,3), (3,3)]:
            choose(f'Row {row}')
            choose(f'Place · Col {col}', 'Space')
        assert ev("mode==='practiceDone' && demo.wet.length===3")
        choose('Start game')
        assert_reflow('board rows')
        first = ev('level(round,seed+round*7919).witness[0]')
        y,x = divmod(first, 7)
        choose(f'Row {y+1}')
        assert_reflow('placement cell')
        choose(f'Place · Col {x+1}')
        assert ev('b.used===1')
        choose('Undo placement')
        assert ev('b.used===0')
        choose('Board controls')
        choose('Inspect board')
        choose('Inspect rows')
        choose('Row 1')
        choose('Column 1')
        assert ev("mode==='readDetail' && detail.text.length>0")
        assert_reflow('board detail')
        choose('Return to game')
        choose('Board controls')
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
        choose('Board controls')
        choose('Run water…')
        choose('Run water now', 'Space')
        frame.wait_for_function("mode==='result' && cleared(b)", timeout=12000)
        assert_reflow('round result')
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
        choose('Board controls')
        choose('Pause')
        choose('Exit game…')
        focus('Exit to Hub')
        page.keyboard.press('Enter')
        page.wait_for_function("document.activeElement.id==='after'")
        for path in [game_url(),'/other/','/switch/?duplicate','/switch/?noFlag']:
            page.goto(url+path)
            f=page.frames[-1]
            assert f.evaluate('window.pipesKeyboardNavigation===false'), path
            assert f.locator('#next').is_visible(), path
            assert not f.locator('#keyboardControls').is_visible(), path
        assert not errors,errors
        print('Native key entry, reverse Tab, Space/Enter, practice, placement/Undo, inspection, options, completion, five-state enlarged-text/compact/reflow layout, exit focus and opt-in isolation passed')
        browser.close()
finally:
    if server:
        server.shutdown()
