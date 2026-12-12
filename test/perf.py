"""Check the HUD with known drawing intervals independently of the simulation."""
import os, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

src=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/'index.html'
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--enable-unsafe-swiftshader'])
    p=b.new_page(viewport=dict(width=720,height=405))
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
    # Drive the real render loop, leaving the browser's other callbacks untouched.
    p.add_init_script('''(()=>{
        const raf=window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame=fn=>{
            if(fn.name==='loop'){window.runGame=fn;return 1;}
            return raf(fn);
        };
    })();''')
    p.goto(src.as_uri())
    assert p.evaluate('window.__ready && typeof window.runGame==="function"'),errors
    def advance(times):
        p.evaluate('(times)=>times.forEach(t=>runGame(t))',times)
        return p.inner_text('#rate')
    assert advance([0,250])=='— FPS'
    assert advance([500])=='4.0 FPS'
    p.keyboard.press('l')
    assert p.inner_text('#intervals')=='平均 250.0 ms　P95 250.0 ms'
    assert '240×144' in p.inner_text('#cells')
    p.keyboard.press('r')
    assert advance([700,2000])=='停止中'
    p.keyboard.press('r')
    assert advance([3250])=='— FPS'
    assert advance([3350,3450,3550,3650,3750])=='10 FPS'
    p.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    assert advance([10000])=='— FPS'
    assert advance([10250,10500])=='4.0 FPS'
    assert p.inner_text('#intervals')=='平均 250.0 ms　P95 250.0 ms'
    p.click('#perf')
    assert not p.is_visible('#timings')
    assert not errors,errors
    print('Frame timing, pause, resume and tab visibility OK')
    b.close()
