"""Confirm Tideworks-only reset, safe cancellation and compact settings."""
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
    choose('Row 1')
    choose('Place')
    ev("()=>{best=123;scores=[{score:123,id:'earlier'}];trained=true}")
    def state():
        return ev('JSON.stringify([b,undoStack,trained,best,scores])')
    before=state()
    choose('Board controls')
    choose('Pause')
    choose('Options')
    assert ev("items.map(a=>a.label.split(' · ')[0])")==[
        'Text to speech','Voice','Graphics','Motion','Auto Scan',
        'Scan speed','Sound effects','Reset progress…','Back']
    choose('Graphics')
    for w,h in [(320,568),(390,844),(568,320),(667,375),(600,600),(800,600),(768,1024),(1024,768)]:
        t.set_viewport_size(dict(width=w,height=h))
        assert t.locator('#help').is_visible() and 'High' in t.locator('#help').inner_text()
        for button in t.locator('#panel button, #help, #go').all():
            r=button.bounding_box()
            assert r['y']>=0 and r['y']+r['height']<=h+1,(w,h,r)
            if min(w,h)>=600 and button.evaluate("a=>a.tagName==='BUTTON'"):
                assert r['height']>=64
    choose('Reset progress')
    assert ev("mode==='resetConfirm' && index===-1") and state()==before
    choose('Back')
    assert state()==before
    choose('Reset progress')
    t.reload()
    assert ev("mode==='pause'") and state()==before
    ev("speech.speak=()=>null")
    choose('Options')
    choose('Reset progress')
    choose('Erase OH NO, PIPES!')
    t.reload()
    assert ev("mode==='title' && !trained && !scores.length && !best && !undoStack.length")
    assert ev("scan.getSettings().autoScan && graphics.get().choice==='high'")
    assert not errors,errors
    browser.close()
