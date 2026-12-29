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
    assert ev("items[0].label==='Start game'")
    choose('Start game')
    ev("()=>{round=2;seed=44;deal();openScreen()}")
    initial=ev('JSON.stringify(b)')
    # Capture the actual renderer arguments and outline strokes.
    ev("""()=>{
      const original=draw
      window.introDraw=[]
      window.introOutlines=0
      const stroke=ctx.strokeRect.bind(ctx)
      ctx.strokeRect=function(...args){
        if(this.strokeStyle==='#ffe379' && args[0]===-.355)introOutlines++
        return stroke(...args)
      }
      draw=function(...args){
        introDraw=args[4]||[]
        introOutlines=0
        return original(...args)
      }
      drawCurrent()
    }""")
    expected=ev("({Obstacles:b.rocks,'Reservoir (+2)':[b.tank],'Gold star':[b.gold],'One-way pipe':[b.arrow],'Violet portals':[b.gate,b.gate+b.w*(b.h-1)],'End square (OUT)':[b.end]})")
    for title in ['Obstacles','Reservoir (+2)','Gold star','One-way pipe','Violet portals','End square (OUT)']:
        assert ev("mode==='specialIntro'")
        assert ev("document.querySelector('#task').textContent")==title
        assert ev("calls.some(line=>line.includes("+repr(title)+"))")
        assert ev('introDraw')==expected[title]
        assert ev('introOutlines')==len(expected[title])
        choose('Repeat explanation')
        assert ev('introDraw')==expected[title]
        assert ev('introOutlines')==len(expected[title])
        assert ev('JSON.stringify(b)')==initial
        choose('Continue')
    assert ev("mode==='row' && introduced.size===6")
    assert ev("introDraw.length===0 && introOutlines===0")
    assert ev('JSON.stringify(b)')==initial
    for cell in ev('level(2,seed+round*7919).witness.slice(0,3)'):
        y,x=divmod(cell,9)
        choose(f'Row {y+1}')
        choose(f'Place · Col {x+1}')
    choose('Undo')
    before=ev('JSON.stringify([b,score,undoStack])')
    choose('Board controls')
    choose('How to play')
    choose('Guided practice')
    choose('Leave practice')
    assert ev('JSON.stringify([b,score,undoStack])')==before
    assert ev("calls.filter(line=>line.includes('Fill 11')).length") == 1
    assert ev("document.querySelector('#task').textContent.includes('11')")
    assert ev("JSON.parse(localStorage.tideworksArcade).run.targetSpoken")
    # Inspect all board cells and the special tiles without consuming a move.
    choose('Board controls')
    choose('Inspect board')
    choose('Water position')
    assert ev("detail.text.includes('facing')")
    choose('Repeat')
    choose('Back')
    choose('Pipe queue')
    assert ev("detail.text.includes('Next 4')")
    choose('Back')
    choose('Special tiles')
    assert ev("mode==='specialGroups' && items.length<=6")
    choose('Fixed pipes')
    assert ev("mode==='readSpecial' && items.length===b.fixed.length+1")
    choose('Row')
    assert ev("detail.text.includes('Fixed') || detail.text.includes('Wet')")
    choose('Back')
    choose('Back')
    assert ev("items[index].label==='Fixed pipes'")
    choose('Portals')
    assert ev("items.length===3")
    choose('Back')
    assert ev("describeCell(b.arrow).includes('One way') && describeCell(b.end).includes('Outlet')")
    choose('Back')
    choose('Inspect rows')
    choose('Row 2')
    choose('Column 3')
    assert ev("detail.text.includes('Row 2, column 3')")
    choose('Back')
    assert ev("items[index].label==='Column 3'")
    choose('Back')
    assert ev("items[index].label==='Row 2'")
    choose('Back')
    choose('Back to game')
    assert ev('JSON.stringify([b,score,undoStack])')==before
    # Compare both levels of the menu against generated board data.
    assert ev("""()=>{
      for(let stage=0;stage<100;stage++){
        for(let seed=1;seed<=10;seed++){
          const board=level(stage,seed).b
          const snapshot=JSON.stringify(board)
          const groups=specialGroups(board)
          if(groups.length>5||groups.some(([,cells])=>!cells.length||cells.length>5))return false
          const actual=new Set(groups.flatMap(([,cells])=>cells))
          const expected=new Set([board.start,board.end,board.tank,board.gold,board.arrow,...board.rocks].filter(i=>i!=null))
          if(board.gate!=null){
            expected.add(board.gate)
            expected.add(board.gate+board.w*(board.h-1))
          }
          if(actual.size!==expected.size||[...expected].some(i=>!actual.has(i)))return false
          if(JSON.stringify(board)!==snapshot)return false
        }
      }
      return true
    }""")
    assert not errors,errors
    browser.close()
