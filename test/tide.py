"""海の呼吸. Run the real clock, shared finder, flow and 8-bit fallback."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,sys
url=(Path(__file__).resolve().parents[1]/'index.html').as_uri()+'?manual&hour=22'
out=Path(sys.argv[1]) if len(sys.argv)>1 else None
if out:out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--enable-unsafe-swiftshader'])
    for w,h in [(1280,720),(390,844),(320,568)]:
        phone=w<1000
        low=w==320
        p=b.new_page(viewport=dict(width=w,height=h),has_touch=phone,is_mobile=phone,
                     reduced_motion='reduce' if low else 'no-preference')
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text[:600]) if m.type=='error' else None)
        p.set_default_timeout(160000)
        if low:
            p.add_init_script("""const ext=WebGL2RenderingContext.prototype.getExtension;
            WebGL2RenderingContext.prototype.getExtension=function(k){
                return k==='EXT_color_buffer_float'?null:ext.call(this,k)}""")
        tap=p.tap if phone else p.click
        ev=p.evaluate
        def snap(f):
            if out:p.screenshot(path=str(out/f'{w}-{f}.jpg'),quality=95)
        def visible():
            assert ev("""[...timePanel.querySelectorAll('button')].filter(el=>el.getClientRects().length)
              .every(el=>{const b=el.getBoundingClientRect();
                return el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))})""")
        def tide(key):
            tap(f'[data-tide="{key}"]')
            assert ev('timePanel.hidden')==(key not in ('auto','off'))
        p.goto(url+('#deep' if low else '#tide'))
        p.wait_for_function('window.__ready')
        ev('window.g=__game;window.s=g.tide;g.fast(4)')
        assert ev("!!g.flowRegion")!=low
        assert ev('s.quiet' if low else "s.phase==='shadow'")
        if not low:
            ev('g.fast(236)')
            assert ev("s.seconds===8 && g.S.SU.uCam.value.x===277")
        snap('start')
        tap('#timeOpen');tap('#tideTab');visible();snap('dial')
        tide('off')
        assert ev('s.quiet && !s.active')
        tide('auto')
        assert ev('!s.quiet && !s.active')
        tide('school')
        tap('#ping')
        ev('g.fast(30)')
        assert ev("s.seconds===15.5 && s.phase==='school'")
        snap('school')
        if low:
            tap('#timeOpen');tide('stars');ev('g.fast(8)')
            assert ev("s.rare && s.phase==='stars'")
            snap('stars')
        elif not phone:
            # Exercise every biome with live GLSL materials.
            for i in range(9):
                ev(f"g.warp({i});s.choose('relay');g.fast(2)")
                assert ev("s.phase==='relay'")
                snap(f'relay-{i}')
            ev("s.choose('auto');g.step(961)")
            assert ev('s.active && s.seconds===1/60')
        else:
            tap('#photoOpen')
            p.wait_for_function('studio.open && c.height===1080')
            n=ev('g.sim.frame')
            tap('#lensTime');visible()
            for width,height in [(844,390),(390,844)]:
                p.set_viewport_size(dict(width=width,height=height))
                p.wait_for_timeout(450);visible()
            tide('stars')
            assert ev('s.seconds===43')
            tap('#shutter')
            p.wait_for_function('!shutter.disabled')
            tap('#film')
            p.wait_for_function('fullPhoto.naturalWidth===1728')
            assert '星降りの潮' in p.inner_text('#photoInfo'),p.inner_text('#photoInfo')
            snap('print')
            tap('#closeAlbum');tap('#endPhoto')
            assert ev('g.sim.frame')==n and ev('s.seconds===43')
        assert not errors,errors
        print(w,'OK')
        p.close()
    b.close()
