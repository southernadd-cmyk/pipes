"""Exercise the real packaged offline release in Chromium on a local HTTP origin."""
import functools
import hashlib
import http.server
import json
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile
import threading
import unittest

ROOT = pathlib.Path(__file__).resolve().parent.parent
PROFILE = '23456789abcdef01' * 2
HOST = r"""<!doctype html><meta charset="utf-8"><style>html,body{margin:0;height:100%}iframe{width:100%;height:95%;border:0}</style>
<button id="launch">Launch downloaded Pipes</button><iframe id="game"></iframe><script>
const BASE='/pipes/', META='switch-hub-offline-meta-v1', PROFILE='23456789abcdef0123456789abcdef01';
const scan={autoScan:new URLSearchParams(location.search).get('mode')!=='two',autoInput:'single',scanInterval:1000,inputSensitivity:50,
spaceBrake:true,waitForSpeech:false,parking:'off',loopsBeforeParking:2};
const voice={ttsEnabled:false,voiceName:'Cloud',voiceIndex:0}, display={reducedMotion:true,highContrast:false,largeText:false,highlight:'yellow'};
localStorage.setItem('narbe-communication-speaker',JSON.stringify({enabled:true,voice:'am_michael'}));
const prefs={'narbe-scan-settings':scan,'narbe-voice-settings':voice,'switch-hub-v1':display};
for(const [k,v] of Object.entries(prefs))localStorage.setItem(k,JSON.stringify(v));
const game=document.querySelector('#game'); let exits=0;
addEventListener('message',e=>{if(e.source!==game.contentWindow||e.origin!==location.origin)return;
 if(e.data.action==='focusBackButton'){exits++;game.src='about:blank';return}
 const key=(e.data.type||'').replace(/-request$/,'');if(prefs[key])game.contentWindow.postMessage({type:key+'-changed',settings:prefs[key]},location.origin)
});
async function active(reg){if(reg.active)return;await new Promise((resolve,reject)=>{const w=reg.installing||reg.waiting;if(!w)throw Error('worker not available');w.addEventListener('statechange',()=>{if(w.state==='activated')resolve();if(w.state==='redundant')reject(Error('worker failed'))})});}
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
// Minimal independent contract host: the real Hub performs the same validation/commit.
async function download(){
 const m=await (await fetch(BASE+'offline-manifest.json',{cache:'no-store'})).json();
 if(m.schemaVersion!==1||m.gameId!=='pipes'||m.entry!=='index.html'||await sha(new TextEncoder().encode(JSON.stringify(m.files)))!==m.version)throw Error('manifest invalid');
 const cacheName='switch-hub-offline-v1:pipes:'+m.version,c=await caches.open(cacheName);let total=0;
 for(const file of m.files){const url=new URL(BASE+file.path,location.origin).href,r=await fetch(url,{cache:'no-store'}),b=await r.clone().arrayBuffer();
 if(!r.ok||b.byteLength!==file.bytes||await sha(b)!==file.sha256)throw Error('resource invalid: '+file.path);
 total+=b.byteLength;await c.put(url,r);}
 if(total!==m.totalBytes)throw Error('size mismatch');
 await active(await navigator.serviceWorker.register(BASE+'offline-worker.js',{scope:BASE}));
 const ptr={schemaVersion:1,gameId:m.gameId,version:m.version,cacheName,totalBytes:total,game:{id:'pipes'},entry:m.entry,files:m.files};
 await (await caches.open(META)).put(BASE+'offline-installed.json',new Response(JSON.stringify(ptr),{headers:{'Content-Type':'application/json'}}));
 await active(await navigator.serviceWorker.register('/switch/fixture-worker.js',{scope:'/switch/'}));return ptr;
}
async function launch(version){
 const r=await (await caches.open(META)).match(BASE+'offline-installed.json'),p=await r.json();
 game.src=BASE+'index.html?hubOffline=1&hubOfflineVersion='+(version||p.version)+'&hubProfile='+PROFILE+'#test';
}
document.querySelector('#launch').onclick=()=>launch();
</script>"""
# Fixture-only Hub shell stays available after closing its tab. The game itself
# must load from its own real service worker, never this fixture.
HOST_WORKER = """self.addEventListener('install',e=>e.waitUntil((async()=>{let c=await caches.open('test-host');for(let m of ['one','two'])await c.add('/switch/?mode='+m);await self.skipWaiting()})()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{if(e.request.mode==='navigate')e.respondWith((async()=>await (await caches.open('test-host')).match(e.request)||fetch(e.request))())});"""

class Handler(http.server.SimpleHTTPRequestHandler):
    blocked=False
    def do_GET(self):
        if self.blocked:
            self.send_error(503, "Test server disconnected")
        else:
            super().do_GET()
    def end_headers(self):
        self.send_header('Cache-Control','no-store')
        super().end_headers()
    def log_message(self,*args):
        pass

class Offline(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        from playwright.sync_api import sync_playwright
        cls.temp=tempfile.TemporaryDirectory()
        root=pathlib.Path(cls.temp.name)
        cls.site=root/'pipes'
        # CI supplies the actual staged Pages tree which will be uploaded.
        # Local test runs assemble a fresh equivalent package.
        if os.environ.get('PIPES_OFFLINE_SITE'):
            shutil.copytree(pathlib.Path(os.environ['PIPES_OFFLINE_SITE']),cls.site)
        else:
            subprocess.run(['node',str(ROOT/'tools/build-site.cjs'),str(cls.site)],check=True)
        fixture=root/'switch';fixture.mkdir()
        (fixture/'index.html').write_text(HOST,encoding='utf8')
        (fixture/'fixture-worker.js').write_text(HOST_WORKER,encoding='utf8')
        cls.server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=root))
        cls.thread=threading.Thread(target=cls.server.serve_forever,daemon=True);cls.thread.start()
        cls.origin='http://127.0.0.1:'+str(cls.server.server_port)
        cls.pw=sync_playwright().start()
        cls.browser=cls.pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    @classmethod
    def tearDownClass(cls):
        cls.browser.close();cls.pw.stop();cls.server.shutdown();cls.server.server_close();cls.temp.cleanup()

    def test_manifest_exact_artifact(self):
        m=json.loads((self.site/'offline-manifest.json').read_text())
        expected=['THREE-LICENSE.txt','favicon.png','game.js','hub-achievements.js','hub.config.json',
                  'index.html','logic.js','profile-storage.js','three.min.js','view.js']
        expected+=['hub/'+p.name for p in (ROOT/'hub').iterdir() if p.is_file()]
        self.assertEqual([f['path'] for f in m['files']],sorted(expected))
        self.assertEqual((self.site/'offline-worker.js').read_bytes(),(ROOT/'offline-worker.js').read_bytes())
        self.assertEqual((self.site/'cover.png').read_bytes(),(ROOT/'cover.png').read_bytes())
        self.assertEqual(sorted(p.relative_to(self.site).as_posix() for p in self.site.rglob('*') if p.is_file()),
                         sorted(expected+['cover.png','offline-manifest.json','offline-worker.js']))
        import re
        html=(self.site/'index.html').read_text()
        self.assertEqual(re.sub(r'\.js\?v=[a-f0-9]{40}"','.js"',html),(ROOT/'index.html').read_text())
        for f in m['files']:
            data=(self.site/f['path']).read_bytes()
            self.assertEqual((len(data),hashlib.sha256(data).hexdigest()),(f['bytes'],f['sha256']))
        self.assertEqual(m['totalBytes'],sum(f['bytes'] for f in m['files']))
        self.assertEqual(m['version'],hashlib.sha256(json.dumps(m['files'],ensure_ascii=False,separators=(',',':')).encode()).hexdigest())
    def test_closed_tab_offline_play_and_resume_both_switch_modes(self):
        for manual in (False,True):
            with self.subTest(two_switch=manual):
                self.play_offline(manual)

    def play_offline(self,manual):
        c=self.browser.new_context(viewport={'width':1200,'height':720})
        # Deterministic mock of browser speech: test local/cloud choice without
        # requiring an installed voice, speaker or network service.
        c.add_init_script("""window.voices=[{name:'Cloud',lang:'en-GB',localService:false},{name:'Local',lang:'en-GB',localService:true}];window.heard=[];
        window.SpeechSynthesisUtterance=function(text){this.text=text};
        Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>voices,speaking:false,addEventListener(){},removeEventListener(){},cancel(){},speak(u){heard.push(u);setTimeout(()=>{u.onstart?.();u.onend?.()},1)}}});""")
        if manual:
            c.add_init_script("""const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(kind,...args){return /webgl/i.test(kind)?null:original.call(this,kind,...args)};""")
        try:
            url=self.origin+'/switch/?mode='+('two' if manual else 'one')
            pg=c.new_page();pg.goto(url)
            ptr=pg.evaluate('download()')
            direct=c.new_page();response=direct.goto(self.origin+'/pipes/');self.assertEqual(response.status,200);self.assertFalse(response.from_service_worker);direct.close()
            pg.close();Handler.blocked=True;c.set_offline(True)
            pg=c.new_page();c.set_offline(True);pg.clock.install(time=1750000000);pg.clock.pause_at(1750000002)
            responses=[];pg.on('response',lambda r:responses.append(r) if '/pipes/' in r.url else None)
            pg.goto(url);pg.locator('#launch').click()
            g=next((f for f in pg.frames if '/pipes/index.html?' in f.url),None) or pg.wait_for_event('framenavigated',predicate=lambda f:'/pipes/index.html?' in f.url,timeout=10000)
            g.wait_for_function("typeof items!=='undefined'&&items.length>0")
            self.assertTrue(any(r.from_service_worker and r.status==200 and '/pipes/index.html?' in r.url for r in responses))
            self.assertFalse(pg.evaluate("async()=>{try{return (await fetch('/pipes/index.html',{cache:'no-store'})).ok}catch{return false}}"))
            self.assertEqual(g.evaluate('scan.getSettings().autoScan'),not manual)
            if manual:self.assertTrue(g.evaluate('renderer===null'))
            else:self.assertTrue(g.evaluate('!!renderer'), 'WebGL path should initialise with software graphics')
            self.assertTrue(g.evaluate('!!maps.plate&&maps.plate.width===256'))
            self.assertTrue(any(r.from_service_worker and 'three.min.js?v=' in r.url for r in responses))
            g.locator('#go').focus();pg.clock.run_for(150)
            def choose(label):
                for _ in range(35):
                    active=g.evaluate("items[index]?.label||''")
                    if active.startswith(label):
                        pg.clock.run_for(65);pg.keyboard.press('Enter');pg.clock.run_for(100);return
                    if manual:
                        pg.clock.run_for(65);pg.keyboard.press('Space')
                    else:pg.clock.run_for(1000)
                self.fail('Cannot choose '+label+' '+g.evaluate('JSON.stringify([mode,index,items.map(x=>x.label)])'))
            # Fresh offline launch, actual tutorial and normal board moves.
            choose('How to play')
            for row,col in ((2,2),(2,3),(3,3)):
                choose('Row '+str(row));choose('Place · Col '+str(col))
            self.assertTrue(g.evaluate("mode==='practiceDone'&&demo.wet.length===3"))
            choose('Start game')
            before=g.evaluate('JSON.stringify(b)')
            choose('Row 1');choose('Place · Col 2')
            self.assertEqual(g.evaluate('b.used'),1)
            choose('Undo')
            self.assertEqual(g.evaluate('JSON.stringify(b)'),before)
            choose('Row 1');choose('Place · Col 2')
            checkpoint=g.evaluate('JSON.stringify([b,undoStack])')
            choose('Board controls');choose('Inspect board');choose('Water position')
            self.assertTrue(g.evaluate('!!detail.text'))
            choose('Back');choose('Back to game')
            self.assertEqual(g.evaluate('JSON.stringify([b,undoStack])'),checkpoint)
            # Offline speaker choice bypasses optional model/bridge and never
            # persists the temporary local substitute.
            g.evaluate("speech.speak('Local fallback',{force:true})");pg.clock.run_for(100)
            self.assertEqual(g.evaluate("heard.find(x=>x.text==='Local fallback').voice.name"),'Local')
            self.assertEqual(g.evaluate('speech.getSettings().voiceName'),'Cloud')
            g.evaluate("voices=[{name:'Cloud',lang:'en-GB',localService:false}];heard.length=0")
            unavailable=g.evaluate("speech.speak('No local',{force:true}).finished")
            self.assertEqual(unavailable,{'reason':'unavailable','started':False})
            self.assertEqual(g.evaluate('heard.length'),0)
            choose('Board controls');choose('Pause');choose('I Need Help')
            pg.clock.run_for(100)
            self.assertTrue(g.evaluate('!helpCall'))
            self.assertIn('I need help, please!',g.locator('#help').inner_text())
            self.assertIn('offline',g.locator('#help').inner_text())
            self.assertEqual(g.locator('#help').get_attribute('aria-live'),'polite')
            choose('Continue')
            self.assertEqual(g.evaluate('JSON.stringify([b,undoStack])'),checkpoint)
            save=g.evaluate('localStorage.getItem(saveKey)')
            self.assertTrue(save and ':pipes:run' in g.evaluate('saveKey'))
            choose('Board controls');choose('Pause');choose('Exit game…');choose('Exit to Hub')
            pg.wait_for_function("exits===1")
            pg.close();pg=c.new_page();c.set_offline(True);pg.goto(url);pg.locator('#launch').click()
            g=next((f for f in pg.frames if '/pipes/index.html?' in f.url),None) or pg.wait_for_event('framenavigated',predicate=lambda f:'/pipes/index.html?' in f.url,timeout=10000)
            g.wait_for_function("typeof items!=='undefined'&&['row','pause'].includes(mode)")
            self.assertEqual(g.evaluate('JSON.stringify([b,undoStack])'),checkpoint)
            self.assertTrue(g.evaluate("JSON.parse(localStorage.getItem(saveKey)).run.b.used===1"))
            # The other profile has no copy of that save.
            pg.evaluate("document.querySelector('#game').src=document.querySelector('#game').src.replace('23456789abcdef0123456789abcdef01','11111111111111111111111111111111')")
            pg.wait_for_function("document.querySelector('#game').contentWindow?.location.search.includes('11111111111111111111111111111111')")
            g.wait_for_function("typeof items!=='undefined'&&mode==='title'")
            self.assertTrue(g.evaluate("mode==='title'&&b.used===0&&saveKey==='switch-hub-save-v1:11111111111111111111111111111111:pipes:run'"))
            self.assertTrue(g.evaluate("JSON.parse(localStorage.getItem('switch-hub-save-v1:23456789abcdef0123456789abcdef01:pipes:run')).run.b.used===1"))
            # Unlisted promotional art and a missing runtime file fail closed;
            # a same-scope asset version query is normalized to its verified key.
            self.assertEqual(g.evaluate("fetch('/pipes/cover.png').then(r=>r.status)"),503)
            self.assertEqual(g.evaluate("fetch('/pipes/game.js?v=old').then(r=>r.status)"),200)
            pg.evaluate("async name=>{let c=await caches.open(name);await c.delete('/pipes/game.js')}",ptr['cacheName'])
            self.assertEqual(g.evaluate("fetch('/pipes/game.js').then(r=>r.status)"),503)
            # A mismatched navigation pin cannot substitute another snapshot.
            pg.evaluate("launch('0'.repeat(64))");pg.wait_for_function("document.querySelector('#game').contentDocument?.body?.innerText.includes('downloaded game is incomplete')")
        finally:
            Handler.blocked=False
            c.close()

if __name__ == '__main__':
    unittest.main()
