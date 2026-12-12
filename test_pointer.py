"""Direct selection and held pointer brake with real browser input."""
from pathlib import Path
from os import getenv
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=getenv('CHROME_BIN'),args=['--disable-webgl'])
    t=browser.new_page(has_touch=True)
    errors=[]
    t.on('pageerror',lambda err:errors.append(str(err)))
    t.goto(Path(__file__).with_name('index.html').resolve().as_uri())
    ev=t.evaluate
    ev("speech.updateSettings({ttsEnabled:false})")
    def tap(x,y):
        rect=t.locator('#water').bounding_box()
        w,h=ev("trainingModes.includes(mode)?[demo.w,demo.h]:[b.w,b.h]")
        s=min(rect['width']/(w+.12),rect['height']/(h+.12))
        t.touchscreen.tap(rect['x']+rect['width']/2+(x+.5-w/2)*s,
                          rect['y']+rect['height']/2+(y+.5-h/2)*s)
    t.get_by_role('button',name='How to play').tap()
    for col,row in [(1,1),(2,1),(2,2)]:
        tap(col,row)
    assert ev("mode==='practiceDone' && demo.used===3")
    t.reload()
    t.get_by_role('button',name='Start game').click()
    tap(*ev('[b.start%b.w,Math.floor(b.start/b.w)]'))
    assert ev("b.used===0")
    tap(0,0)
    assert ev("b.used===1 && undoStack.length===1")
    t.locator('#undo').tap()
    assert ev("b.used===0")
    t.clock.install(time=1750000000)
    t.clock.pause_at(1750000002)
    ev("scan.setScanSpeedIndex(0);scan.updateSettings({autoScan:true,spaceBrake:true});controller.step(1)")
    t.locator('#next').hover()
    t.mouse.down()
    old=ev('index')
    t.clock.run_for(3200)
    assert ev("braking") and ev('index')==old
    t.mouse.move(1,1)
    t.mouse.up()
    t.clock.run_for(980)
    assert not ev("braking") and ev('index')==old
    t.clock.run_for(30)
    assert ev('index')!=old
    t.locator('#next').tap()
    assert ev('braking')
    t.locator('#next').tap()
    assert not ev('braking')
    assert not errors,errors
    browser.close()
