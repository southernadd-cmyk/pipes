"""Check Enter-only pause and forced Help without real audio."""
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
    ev("""()=>{
        speech.updateSettings({ttsEnabled:false})
        speech.speak=(text,options)=>{
            if(options?.force) calls.push(text)
            return {finished:new Promise(resolve=>window.doneHelp=resolve)}
        }
    }""")
    choose('Start game')
    saved=ev('JSON.stringify(b)')
    choose('Board controls')
    choose('Pause')
    choose('I Need Help')
    t.clock.run_for(3000)
    assert ev('calls.at(-1)')=='I need help, please! I need help, please!'
    assert ev("items[index].label==='I Need Help' && !!helpCall")
    ev("doneHelp({reason:'end'})")
    for label in ['Options','Back','Restart game','Back','Main menu','Back to pause','Continue']:
        choose(label)
    assert ev("mode==='row' && !speech.getSettings().ttsEnabled")
    assert saved==ev('JSON.stringify(b)')
    assert not errors,errors
    browser.close()
