"""Exercise shared quality through the switch menu and across reloads."""
from os import getenv
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=getenv('CHROME_BIN'),args=['--disable-webgl'])
    t=browser.new_page()
    errors=[]
    t.on('pageerror',lambda error: errors.append(str(error)))
    t.clock.install(time=1750000000)
    t.clock.pause_at(1750000002)
    t.goto(Path(__file__).with_name('index.html').resolve().as_uri()+'?scan=auto')
    ev=t.evaluate
    ev("""()=>{
      scan.setScanSpeedIndex(0)
      speech.updateSettings({ttsEnabled:true})
      window.calls=[]
      speech.speak=text=>{calls.push(text);return null}
    }""")
    def choose(label):
        for _ in range(18):
            if ev("items[index]?.label||''").startswith(label):
                t.clock.run_for(65)
                t.keyboard.press('Enter')
                return
            t.clock.run_for(1000)
        raise AssertionError((label,ev('[mode,index]'),errors))
    choose('Start game')
    choose('Board controls')
    choose('Pause')
    choose('Options')
    saved=ev('JSON.stringify([b,score,undoStack])')
    for setting in ['high','standard','low']:
        choose('Graphics')
        assert ev('graphics.get().choice')==setting,ev('graphics.get()')
        assert ev('calls.at(-1)').startswith('Graphics quality'),ev('calls.at(-1)')
        assert ev('JSON.stringify([b,score,undoStack])')==saved
    assert ev('graphics.pixelRatio(2,1920,1080)')<=2/3
    t.reload()
    ev('graphics.ready')
    assert ev("graphics.get().choice==='low'")
    ev("graphics.cycle(); NarbeGraphics.setHub('standard')")
    assert ev("graphics.get().choice==='hub' && graphics.get().mode==='standard'")
    assert not errors,errors
    browser.close()

    browser=pw.chromium.launch(executable_path=getenv('CHROME_BIN'),args=[
        '--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
    t=browser.new_page(device_scale_factor=2)
    t.on('pageerror',lambda error: errors.append(str(error)))
    t.goto(Path(__file__).with_name('index.html').resolve().as_uri())
    assert t.evaluate('!!renderer')
    for width,height in [(1024,768),(768,1024),(2560,1440)]:
        t.set_viewport_size(dict(width=width,height=height))
        t.evaluate("graphics.setChoice('high');drawCurrent()")
        pixels="()=>$('water').width*$('water').height"
        high=t.evaluate(pixels)
        t.evaluate("graphics.setChoice('low')")
        low=t.evaluate(pixels)
        assert 0<low<=921600 and low<high
        assert t.evaluate("graphics.label().includes('full change next launch')")
    t.reload()
    assert t.evaluate("!!renderer && !graphics.get().pendingLaunch && graphics.isLightweight()")
    assert not errors,errors
    browser.close()
