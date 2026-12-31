"""Check magnified inspection and scan targets on dense boards."""
from pathlib import Path
from os import getenv
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=getenv('CHROME_BIN'),args=['--disable-webgl'])
    t=browser.new_page()
    errors=[]
    t.on('pageerror',lambda error: errors.append(str(error)))
    t.goto(Path(__file__).with_name('index.html').resolve().as_uri())
    ev=t.evaluate
    ev("()=>{round=8;seed=44;deal();mode='readCell';inspectRow=5;openScreen()}")
    before=ev('JSON.stringify(b)')
    for width,height in [(600,600),(800,600),(600,800),(768,1024),(1024,768),(1180,820)]:
        t.set_viewport_size(dict(width=width,height=height))
        for col in [0,8]:
            ev('col=>{index=col;paint()}',col)
            assert ev("$('position').textContent").startswith(f'Row 6 · Col {col+1}')
            assert ev("$('lens').getContext('2d').getImageData(96,96,1,1).data[3]")>0
            for name in ['next','go','lens']:
                rect=t.locator('#'+name).bounding_box()
                minimum=96 if name=='lens' else 64
                assert rect and min(rect['width'],rect['height'])>=minimum,(width,height,name,rect)
                assert rect['y']>=0 and rect['y']+rect['height']<=height,(width,height,name,rect)
                assert rect['x']>=0 and rect['x']+rect['width']<=width,(width,height,name,rect)
            assert ev("$('base').clientHeight>160")
        ev('index=9;paint()')
        assert ev("$('lens').hidden")
    ev("()=>{mode='cell';row=1;openScreen();index=0;paint()}")
    for width,height in [(800,600),(600,800),(1024,768),(768,1024)]:
        t.set_viewport_size(dict(width=width,height=height))
        assert t.locator("#lens").is_visible()
        for name in ["next","go","undo"]:
            rect=t.locator("#"+name).bounding_box()
            assert min(rect["width"],rect["height"])>=64 and rect["y"]+rect["height"]<=height,(width,height,name,rect)
    # Taller phones have room for a full-width feed chute under the
    # width-limited board. Ensure the late, dense board and real controls
    # still fit while both the selected and next pieces are legible.
    t.set_viewport_size({'width':390,'height':844})
    ev('paint()')
    rack=t.locator('#rack').bounding_box()
    side=t.locator('aside').bounding_box()
    assert rack['width']>=side['width']*.9,(rack,side)
    assert t.locator('#q0').bounding_box()['width']>=75
    assert t.locator('#q1').bounding_box()['width']>=55
    assert t.locator('#base').bounding_box()['height']>160
    for name in ['next','go','undo']:
        rect=t.locator('#'+name).bounding_box()
        assert min(rect['width'],rect['height'])>=64 and rect['y']+rect['height']<=844,(name,rect)
    assert ev('document.documentElement.scrollHeight<=innerHeight+1')
    assert before==ev('JSON.stringify(b)')
    assert not errors,errors
    browser.close()
