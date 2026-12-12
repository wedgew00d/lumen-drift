"""Check encounter controls, shader output, and frozen comparisons in Chromium.
Set CHROME_BIN as needed. Arguments: [index or standalone HTML] [image folder].
"""
from pathlib import Path
import os,sys
from playwright.sync_api import sync_playwright

src=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/'index.html'
out=Path(sys.argv[2]) if len(sys.argv)>2 else None
if out: out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--enable-unsafe-swiftshader'])
    for w,h in [(1280,720),(844,390),(390,844),(320,568)]:
        touch=w!=1280
        p=b.new_page(viewport=dict(width=w,height=h),is_mobile=touch,has_touch=touch)
        errors=[]
        p.on('pageerror',lambda e: errors.append(str(e)))
        p.on('console',lambda msg: errors.append(msg.text) if msg.type=='error' else None)
        p.goto(src.as_uri()+'?manual#deep')
        p.wait_for_function('window.__ready')
        def save(name):
            if out: p.screenshot(path=str(out/f'{w}-{name}.png'))
        tap=p.tap if touch else p.click
        p.evaluate('__game.fast(32)')
        assert p.is_visible('#watch')
        def check_meter():
            assert p.is_visible('#perf')
            iw,ih,scale=p.evaluate('__game.view')
            assert p.inner_text('#outRes')==f'{iw*scale}×{ih*scale}'
            assert p.inner_text('#baseRes')==f'{iw}×{ih}'
            assert p.evaluate('''() => {
                const a=document.querySelector('#perf').getBoundingClientRect();
                return a.left>=0 && a.right<=innerWidth && a.bottom<innerHeight/4 &&
                  ['#brand','#read','#clean','#lab','#fxBtn','#fsBtn','nav'].every(sel=>{
                    const b=document.querySelector(sel).getBoundingClientRect();
                    return b.left>=a.right||b.top>=a.bottom||b.right<=a.left||b.bottom<=a.top;
                  });
            }''')
        check_meter()
        save('swim')
        if touch: tap('#watch')
        else: p.keyboard.press('c')
        p.evaluate('__game.fast(60)')
        view=p.evaluate('__game.observation')
        assert view['watching'] and view['zoom']>1 and view['focus']==1
        save('lens')
        if touch: tap('#ping')
        else: p.keyboard.press('q')
        p.evaluate('__game.fast(78)')
        tap('#hold')
        assert p.inner_text('#rate')=='停止中'
        frame=p.evaluate('__game.sim.frame')
        if not touch:
            p.keyboard.press('h')
            assert not p.is_visible('#perf')
            p.evaluate("document.querySelector('#clean').style.opacity=0")
            # Draw a complete frame each time, without ticking the simulation.
            def shot(name):
                p.evaluate('__game.draw()')
                assert p.evaluate('__game.sim.frame')==frame
                save(name)
                return p.screenshot()
            ref=shot('new')
            p.keyboard.press('i')
            assert shot('bio-off')!=ref
            assert not p.evaluate('__game.S.bio.u.bioOn.value')
            p.keyboard.press('i')
            assert shot('bio-on')==ref
            assert p.evaluate('__game.S.bio.u.bioShadow.value')
            p.keyboard.press('t')
            assert not p.evaluate('__game.FX.optics')
            assert shot('optics-off')!=ref
            p.keyboard.press('t')
            assert shot('optics-on')==ref
            p.keyboard.press('j')
            assert not p.evaluate('__game.FX.glass')
            assert shot('old')!=ref
            assert not p.evaluate('__game.S.bio.u.bioOn.value')
            p.keyboard.press('j')
            assert shot('restored')==ref
            for key in ['diffuseBell','drift']:
                p.evaluate('(key)=>__game.FX[key]=false',key)
                assert shot(key)!=ref, key
                p.evaluate('(key)=>__game.FX[key]=true',key)
                assert shot('restored')==ref, key
            p.keyboard.down('d')
            p.evaluate('__game.fast(60)')
            p.keyboard.up('d')
            assert not p.evaluate('__game.observation.watching')
            p.keyboard.press('h')
            check_meter()
        else:
            tap('#fxBtn')
            toggle=p.locator('#fxList button',has_text='生物の動的照明')
            for state in [False,True]:
                toggle.tap()
                p.evaluate('__game.draw()')
                assert p.evaluate('__game.S.bio.u.bioOn.value')==state
                assert p.evaluate('__game.sim.frame')==frame
            p.evaluate("document.querySelector('#fxBtn').click()")
            tap('#watch')
            p.evaluate('__game.fast(60)')
        assert p.evaluate('__game.observation.zoom')==1
        tap('#jump')
        p.evaluate('__game.step(1)')
        assert p.inner_text('#zone')=='星灯洞'
        tap('#jump')
        p.evaluate('__game.step(1)')
        assert p.inner_text('#zone')=='星鯨の大空洞'
        tap('#jump')
        p.evaluate('__game.step(1)')
        assert p.inner_text('#zone')=='黒煙の庭'
        tap('#jump')
        p.evaluate('__game.step(1)')
        assert p.inner_text('#zone')=='月虹の晶洞'
        tap('#jump')
        p.evaluate('__game.step(1)')
        assert p.inner_text('#zone')=='沈没船の墓場'
        tap('#jump')
        p.evaluate('__game.step(1)')
        assert p.inner_text('#zone')=='星環の淵'
        tap('#jump')
        p.evaluate('__game.step(1)')
        assert not p.is_visible('#watch')
        if touch and w==390:
            # Check the same WebGL context after rotating a portrait phone.
            p.set_viewport_size(dict(width=932,height=430))
            p.evaluate('__game.layout();__game.warp(2);__game.fast(40)')
            check_meter()
            save('rotated')
        assert not errors, errors
        print(w,'OK',round(view['zoom'],2))
        p.close()
    b.close()
