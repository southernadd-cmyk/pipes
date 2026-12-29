"""Browser checks. Install Python Playwright and Chromium before running."""
from pathlib import Path
from os import getenv
from playwright.sync_api import sync_playwright

with sync_playwright() as driver:
    browser = driver.chromium.launch(executable_path=getenv('CHROME_BIN'))
    page = browser.new_page(viewport={'width': 1024, 'height': 768})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(Path(__file__).with_name('index.html').resolve().as_uri())
    def key(name):
        page.wait_for_timeout(65)  # Respect the Hub's 50 ms default cooldown.
        page.keyboard.press(name)
    evaluate = page.evaluate

    def select(label):
        for _ in range(16):
            if page.locator('#choice').text_content().startswith(label):
                key('Enter')
                return
            key('Space')
        raise AssertionError((label, errors, evaluate('mode'),evaluate('index')))

    def snapshot():
        return evaluate('({b,score,spare,best,scores,round})')

    # Check actual behaviour against the audit, including known gaps.
    assert evaluate('index===-1')
    key('Enter')
    assert evaluate("mode==='title' && index===-1")
    page.wait_for_timeout(65)
    page.keyboard.down('Space')
    assert evaluate('index===-1')
    page.keyboard.up('Space')
    assert evaluate("items[index].label==='How to play'")
    select('Options')
    select('Sound')
    assert page.locator('#choice').text_content().startswith('Sound')
    select('Back')
    select('Start game')
    assert page.locator('#undo').is_disabled()
    before = snapshot()
    grid = page.get_by_role('table', name='Pipe board by row and column')
    assert grid.get_by_role('cell').count() == before['b']['w'] * before['b']['h']
    assert grid.get_by_role('rowheader').count() == before['b']['h']
    assert grid.locator('button, [tabindex]').count() == 0
    assert 'Inlet' in grid.text_content()
    assert ('Outlet' in grid.text_content()) == (before['b'].get('end') is not None)
    target = grid.get_by_role('cell').nth(1)
    empty = target.text_content()
    select('Row 1')
    select('Place · Col 2')
    assert target.text_content() != empty
    once = snapshot()
    select('Row 1')
    select('Replace')
    assert snapshot()['b']['penalty'] == 50
    page.reload()
    select('Undo placement')
    assert snapshot() == once
    page.locator('#undo').click()
    assert snapshot() == before
    assert target.text_content() == empty
    assert page.locator('#undo').is_disabled()

    # Leave the inlet disconnected. Undo the placement causing a spill.
    for _ in range(4):
        select('Row 1')
        key('Space')
        key('Enter')
    before = snapshot()
    select('Row 1')
    key('Space')
    key('Enter')
    assert evaluate("mode==='result' && b.done")
    page.reload()
    select('Undo placement')
    assert snapshot() == before
    assert evaluate("!items.some(a=>a.label.startsWith('Run water'))")
    select('Board controls')
    assert evaluate("mode==='tools'")
    select('Run water')
    select('Run water now')
    page.wait_for_function("mode==='result'")
    assert page.locator('#undo').is_disabled()
    select('Use spare')
    assert not evaluate('spare || undoStack.length')

    # Use a deterministic fixture to exercise flow, reservoir and score rollback.
    evaluate("()=>{round=1;seed=1234;deal();openScreen()}")
    while evaluate("mode==='specialIntro'"):
        select('Continue')
    route = evaluate('level(round,seed+round*7919).witness')
    for cell in route:
        y, x = divmod(cell, 8)
        before = snapshot()
        for attempt in range(2):
            select(f'Row {y+1}')
            select(f'Place · Col {x+1}')
            if not attempt:
                select('Undo placement')
                assert snapshot() == before
    while not evaluate('b.done'):
        before = snapshot()
        cell = evaluate('b.tiles && Object.keys(b.tiles).map(Number).find(i=>open(b,i)&&i!==ahead(b))')
        if cell is None:
            cell = evaluate('Array.from({length:b.w*b.h},(_,i)=>i).find(i=>open(b,i)&&i!==ahead(b))')
        y, x = divmod(cell, 8)
        select(f'Row {y+1}')
        select(('Replace −50' if str(cell) in before['b']['tiles'] else 'Place') + f' · Col {x+1}')
    assert evaluate('cleared(b)&&scores.length===1')
    select('Undo placement')
    assert snapshot() == before
    for w,h in [(320,568),(390,844),(667,375),(844,390),(768,1024),(1024,768),(1366,768)]:
        page.set_viewport_size({'width':w,'height':h})
        rect = page.locator('#undo').bounding_box()
        assert rect['y'] + rect['height'] <= h
        if min(w,h)>=768:
            assert rect['height'] >= 64
    assert not errors, errors
    print('Undo, settings, save and layout checks complete')
    browser.close()
