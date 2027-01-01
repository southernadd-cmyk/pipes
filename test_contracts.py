"""Waterworks: switch-only pagination, real Gold routes and save restoration."""
from pathlib import Path
from os import getenv
from playwright.sync_api import sync_playwright

routes = {
    'Street repairs': [15,9,16,11,10,25,18],
    'Over the edge': [2,19,20,40,47,46,45,36,27,37,39],
    'All stations': [0,19,9,42,46,1,38,47,31,40,32,24],
}
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=getenv('CHROME_BIN'), args=['--disable-webgl'])
    for width,height,automatic,name in [(1280,720,False,'Street repairs'),(853,426,False,'Over the edge'),(390,844,True,'All stations')]:
        page = browser.new_page(viewport={'width':width,'height':height})
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.clock.install(time=1750000000)
        page.clock.pause_at(1750000002)
        page.goto(Path(__file__).with_name('index.html').as_uri())
        ev=page.evaluate
        tick=page.clock.run_for
        ev("speech.updateSettings({ttsEnabled:false});scan.updateSettings({parking:'off',spaceBrake:false});scan.setAutoScan(%s);scan.setScanSpeedIndex(0)" % str(automatic).lower())
        def press(key):
            tick(100)
            page.keyboard.press(key)
        def choose(label):
            for _ in range(30):
                tick(100)
                if ev("items[index]?.label||''").startswith(label):
                    page.keyboard.press('Enter');tick(100)
                    return
                if automatic: tick(1000)
                else: press('Space')
            raise AssertionError((label,ev('[mode,index,items.map(x=>x.label)]')))
        def layout():
            assert ev("""()=>{const p=document.querySelector('#panel');return !p.hidden && p.scrollHeight<=p.clientHeight+1 && [...p.querySelectorAll('button')].every(b=>{const r=b.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight+1&&r.left>=0&&r.right<=innerWidth+1})}"""),ev("({height:innerHeight,panel:[document.querySelector('#panel').clientHeight,document.querySelector('#panel').scrollHeight]})")
        choose('Waterworks')
        assert ev("items.slice(0,3).map(x=>x.id).join(',')==='cross,spring,port'")
        layout()
        choose('More contracts')
        assert ev("items.slice(0,3).map(x=>x.id).join(',')==='works,border,stations'")
        layout()
        choose('Previous contracts')
        choose('More contracts')
        choose(name)
        choose('Start contract')
        while ev("mode==='specialIntro'"): choose('Continue')
        assert ev("mode==='row'")
        w=ev('b.w')
        for i in routes[name]:
            y,x=divmod(i,w)
            choose(f'Row {y+1}')
            choose(f'Place · Col {x+1}')
        if ev("mode==='row'"):
            choose('Board controls')
            choose('Run water…')
            choose('Run water now')
            tick(5000)
        assert ev("mode==='result'&&contractResult(contract,b).medal===3"),ev('[mode,contractResult(contract,b),b]')
        choose('Contracts')
        if ev("mode==='resultConfirm'"): choose('Confirm · Contracts')
        assert ev("mode==='contracts'&&contractPage===1&&Object.values(medals).includes(3)"), ev("[mode,index,contractPage,medals,items.map(x=>x.label)]")
        assert ev("items.find(i=>i.label.startsWith(%s)).label.endsWith('Gold')" % repr(name))
        layout()
        choose('Previous contracts')
        assert ev("items[0].id==='cross'")
        choose('Back to main menu')
        assert ev("mode==='title'")
        assert not errors,errors
        print(f'{width}x{height}: {name}, Gold, {"one" if automatic else "two"} switch, fits and returns')
        page.close()
    browser.close()
