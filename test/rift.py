"""Exercise the encounter on desktop and emulated touchscreen layouts."""
from pathlib import Path
import os, sys
from playwright.sync_api import sync_playwright

src = Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/'index.html'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--enable-unsafe-swiftshader'])
    for w,h in [(1280,720),(844,390),(390,844),(320,568)]:
        touch=w!=1280
        p=browser.new_page(viewport=dict(width=w,height=h),is_mobile=touch,has_touch=touch)
        errors=[]
        p.on('pageerror', lambda err: errors.append(str(err)))
        p.on('console', lambda m: errors.append(m.text) if m.type=='error' else None)
        p.goto(src.as_uri()+'?manual#twilight')
        p.wait_for_function('window.__ready')
        p.evaluate('''()=>{
          const sound=DiveAudio.event;
          window.answers=0;
          DiveAudio.event=e=>{if(e.t==='answer')answers++;sound(e)};
          __game.fast(95);
        }''')
        assert p.evaluate('__game.S.openRift.visible && !__game.S.closedRift.visible')
        assert p.evaluate('riftContact(210,-900,0)===null')
        if touch:
            assert p.evaluate("""()=>{
              const rect=q=>document.querySelector(q).getBoundingClientRect();
              return rect("#stick").right < rect(".lamp").left && rect("#lab").right < rect("#clean").left;
            }""")
        if touch: p.tap('#ping')
        else: p.keyboard.press('q')
        assert p.evaluate('__game.echo!==null && !__game.echo.sounded')
        p.evaluate('__game.fast(65)')
        assert p.evaluate('answers===1 && __game.echo.sounded')
        tap=p.tap if touch else p.click
        tap('#hold')
        frame=p.evaluate('__game.sim.frame')
        for old in (True,False):
            tap('#compare')
            p.evaluate('__game.draw()')
            assert p.evaluate('[__game.S.closedRift.visible,__game.S.openRift.visible,__game.sim.frame,answers]')==[old,not old,frame,1]
        if len(sys.argv)>2: p.screenshot(path=sys.argv[2]+str(w)+'.png')
        tap('#jump')
        p.evaluate('__game.step(2)')
        assert p.evaluate('__game.echo===null && !__game.S.openRift.visible')
        p.evaluate('__game.warp(1);__game.input({right:true,boost:true});__game.fast(140)')
        assert p.evaluate('__game.sim.p.x>220 && !DiveSim.solid(__game.sim.p.x+6,__game.sim.p.y)')
        assert not errors, errors
        print(w,'passed')
        p.close()
    browser.close()
