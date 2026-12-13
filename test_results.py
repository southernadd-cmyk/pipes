"""Enter-only integration checks for results, reload, Undo and local ranking."""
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
    def state():
        return ev("JSON.stringify([b,round,score,best,scores,spare,undoStack,runId])")

    choose('Start game')
    ev('()=>{seed=1234;deal();openScreen()}')
    for _ in range(5):
        choose('Row 1')
        choose('Replace' if ev('b.used') else 'Place')
    assert ev("mode==='result' && !cleared(b)")
    spill=state()
    choose('Use spare')
    assert ev("mode==='resultConfirm' && spare")
    assert 'clears Undo' in ev("calls.at(-1)")
    choose('Back')
    assert state()==spill
    choose('Main menu')
    t.reload()
    assert ev("mode==='result'") and state()==spill
    choose('Use spare')
    choose('Confirm')
    assert ev("mode==='row' && !spare && !undoStack.length && !b.used")

    # Complete a generated route, then finish by placing unused tiles.
    for cell in ev('level(round,seed+round*7919).witness'):
        y,x=divmod(cell,7)
        choose(f'Row {y+1}')
        choose(f'Place · Col {x+1}')
    for _ in range(10):
        if ev('b.done'):
            break
        before=state()
        cell=ev('Array.from({length:b.w*b.h},(_,i)=>i).find(i=>open(b,i)&&!(i in b.tiles)&&i!==ahead(b))')
        y,x=divmod(cell,7)
        choose(f'Row {y+1}')
        choose(f'Place · Col {x+1}')
    assert ev("mode==='result' && cleared(b) && scores.length===1")
    win=state()
    choose('High scores')
    choose('Back')
    choose('Next round')
    assert ev("mode==='resultConfirm'") and state()==win
    t.reload()
    assert ev("mode==='result'") and state()==win
    choose('Undo placement')
    assert state()==before
    choose(f'Row {y+1}')
    choose(f'Place · Col {x+1}')
    choose('Next round')
    choose('Confirm')
    while ev("mode==='specialIntro'"):
        choose('Continue')
    assert ev("round===1 && !undoStack.length && scores.length===1 && scores[0].score===score")
    assert not errors,errors
    browser.close()
