"""Visit the vault by swimming and by jump. Check a single, delayed reply."""
from pathlib import Path
import os,sys
from playwright.sync_api import sync_playwright

src=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/'index.html'
out=Path(sys.argv[2]) if len(sys.argv)>2 else None
if out: out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--enable-unsafe-swiftshader'])
    for w,h in [(1280,720),(390,844),(844,390),(320,568)]:
        touch=w!=1280
        p=b.new_page(viewport=dict(width=w,height=h),is_mobile=touch,has_touch=touch)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        p.goto(src.as_uri()+'?manual#whale')
        def save(name):
            if out: p.screenshot(path=str(out/f'{w}-{name}.jpg'),quality=95)
        tap=p.tap if touch else p.click
        p.evaluate('''()=>{
            window.calls=0;
            const original=DiveAudio.event;
            DiveAudio.event=e=>{if(e.t==='whale')calls++;original(e)};
            __game.fast(48);
        }''')
        assert p.inner_text('#zone')=='星鯨の大空洞'
        assert p.evaluate('__game.whale.pod.visible')
        save('entry')
        assert not p.is_visible('#timings')
        tap('#perf')
        assert '240×144' in p.inner_text('#cells')
        tap('#perf')
        if touch: tap('#watch')
        else: p.keyboard.press('c')
        p.evaluate('__game.fast(60)')
        assert p.evaluate('__game.observation.focus')==1
        if touch: tap('#ping')
        else: p.keyboard.press('q')
        assert p.evaluate('!__game.song.sounded && !calls')
        p.evaluate('__game.fast(84)')
        assert p.evaluate('__game.song.sounded && calls===1')
        assert p.evaluate('__game.S.spurLight.l.position.x>1200 && __game.S.fanLight.l.intensity>.1')
        save('reply')
        if touch:
            tap('#fxBtn')
            control=p.locator('.pbtn',has_text='尾びれの水流と航跡')
            for state in (False,True):
                control.tap()
                p.evaluate('__game.draw()')
                assert p.evaluate('__game.wake.uniforms.live.value')==state
            tap('#fxBtn')
        if not touch:
            p.keyboard.press('r')
            p.keyboard.press('h')
            p.evaluate("document.querySelector('#clean').style.opacity=0")
            def shot():
                p.evaluate('__game.draw()')
                return p.screenshot(type='jpeg',quality=94)
            ref=shot()
            p.keyboard.press('i')
            assert shot()!=ref and p.evaluate('__game.S.spurLight.l.intensity===0')
            p.keyboard.press('i')
            p.keyboard.press('k')
            off=shot()
            assert ref!=off
            p.keyboard.press('k')
            assert ref==shot()
            if out:
                (out/'whale-on.jpg').write_bytes(ref)
                (out/'whale-off.jpg').write_bytes(off)
            p.keyboard.press('h')
            p.keyboard.press('4')
            p.evaluate('__game.input({right:true,boost:true});__game.fast(158)')
            save('approach')
            p.evaluate('__game.fast(78);__game.input(null)')
            save('crossing')
            assert p.inner_text('#zone')=='星鯨の大空洞'
            assert p.evaluate('__game.song===null && calls===1')
            p.keyboard.press('5')
            p.evaluate('__game.input({left:true,boost:true});__game.fast(162);__game.input(null)')
            assert p.inner_text('#zone')=='星灯洞'
            p.keyboard.press('5')
            p.evaluate('__game.fast(6)')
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
        assert p.inner_text('#zone')=='有光層'
        assert p.evaluate('__game.S.spurLight.l.position.x===733 && __game.S.fanLight.l.position.x===976')
        assert not errors,errors
        print(w,'OK')
        p.close()
    b.close()
