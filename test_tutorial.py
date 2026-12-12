"""Replay the tutorial with Enter only and check target announcements."""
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
    choose('How to play')
    choose('Row 1')
    assert ev("mode==='practiceMiss' && demo.used===0")
    choose('Try again')
    for row,col in [(2,2),(2,3),(3,3)]:
        choose(f'Row {row}')
        choose(f'Place · Col {col}')
    assert ev("mode==='practiceDone' && demo.wet.length===3 && !score && !b.used")
    choose('Instructions')
    for i in range(9):
        choose('Next page')
    assert ev("lesson===9")
    choose('Back')
    choose('Start game')
    ev("()=>{round=2;seed=44;deal();openScreen()}")
    for cell in ev('level(2,seed+round*7919).witness.slice(0,3)'):
        y,x=divmod(cell,9)
        choose(f'Row {y+1}')
        choose(f'Place · Col {x+1}')
    choose('Undo')
    before=ev('JSON.stringify([b,score,undoStack])')
    choose('How to play')
    choose('Guided practice')
    choose('Leave practice')
    assert ev('JSON.stringify([b,score,undoStack])')==before
    assert ev("calls.filter(line=>line.includes('Fill 11')).length") == 1
    assert ev("document.querySelector('#task').textContent.includes('11')")
    assert ev("JSON.parse(localStorage.tideworksArcade).run.targetSpoken")
    assert not errors,errors
    browser.close()
