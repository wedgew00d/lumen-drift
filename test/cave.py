"""Starfall Grotto traversal and lighting. Run like test/glass.py."""
from pathlib import Path
import os, sys
from playwright.sync_api import sync_playwright

src=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/'index.html'
out=Path(sys.argv[2]) if len(sys.argv)>2 else None
if out: out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--enable-unsafe-swiftshader'])
    for w,h in [(1280,720),(390,844),(844,390),(320,568)]:
        touch=w!=1280
        p=browser.new_page(viewport=dict(width=w,height=h),is_mobile=touch,has_touch=touch)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        p.goto(src.as_uri()+'?manual#grotto')
        p.wait_for_function('window.__ready')
        def save(name):
            if out: p.screenshot(path=str(out/f'{w}-{name}.png'))
        p.evaluate('__game.fast(50)')
        assert p.inner_text('#zone')=='星灯洞' and p.is_visible('#perf')
        save('entry')
        if touch: p.tap('#watch')
        else: p.keyboard.press('c')
        p.evaluate('__game.fast(57)')
        assert p.evaluate('__game.observation.watching && __game.observation.focus===1')
        save('lens')
        p.evaluate('''()=>{const play=DiveAudio.event; window.answers=0;
            DiveAudio.event=e=>{if(e.t==="coral") answers++; play.call(DiveAudio,e)}}''')
        if touch: p.tap('#ping')
        else: p.keyboard.press('q')
        p.evaluate('__game.fast(15)')
        assert p.evaluate('answers')==0
        p.evaluate('__game.fast(46)')
        assert p.evaluate('answers')==1
        save('answer')
        if not touch:
            p.keyboard.press('r')
            p.keyboard.press('h')
            p.evaluate("document.querySelector('#clean').style.opacity=0")
            frame=p.evaluate('__game.sim.frame')
            def capture():
                p.evaluate('__game.draw()')
                assert p.evaluate('__game.sim.frame')==frame
                return p.screenshot()
            ref=capture()
            p.keyboard.press('n')
            assert not p.evaluate('__game.FX.strata') and capture()!=ref
            p.keyboard.press('n')
            assert capture()==ref
            p.keyboard.press('h')
            p.keyboard.press('3')
            p.evaluate('__game.step(1)')
            assert p.inner_text('#zone')=='無光層'
            p.keyboard.down('d')
            p.keyboard.down('Shift')
            p.evaluate('__game.fast(254)')
            p.keyboard.up('d')
            p.keyboard.up('Shift')
            assert p.evaluate('__game.sim.p.x')>865 and p.inner_text('#zone')=='星灯洞'
            p.keyboard.press('4')
            p.evaluate('__game.step(1)')
            assert p.evaluate('__game.sim.p.x')==901
        else:
            p.tap('#jump')
            p.evaluate('__game.step(1)')
            assert p.inner_text('#zone')=='星鯨の大空洞'
            p.tap('#jump')
            p.evaluate('__game.step(1)')
            assert p.inner_text('#zone')=='黒煙の庭'
            p.tap('#jump')
            p.evaluate('__game.step(1)')
            assert p.inner_text('#zone')=='月虹の晶洞'
            p.tap('#jump')
            p.evaluate('__game.step(1)')
            assert p.inner_text('#zone')=='沈没船の墓場'
            p.tap('#jump')
            p.evaluate('__game.step(1)')
            assert p.inner_text('#zone')=='星環の淵'
            p.tap('#jump')
            p.evaluate('__game.step(1)')
            assert p.inner_text('#zone')=='有光層'
        assert not errors,errors
        print(w,'OK')
        p.close()
    browser.close()
