"""深海の生態系. Exercise the dive, the answering chorus and the photo dial."""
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
        p.set_default_timeout(210000)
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

        p.goto(url+'#life')
        p.wait_for_function('window.__ready')
        ev("""window.g=__game;window.s=g.tide;window.l=g.life;window.sounds=[];
            const log=DiveAudio.event;
            DiveAudio.event=e=>{sounds.push(e.t);log(e)};
            g.fast(104)""")
        assert ev("!!g.flowRegion")!=low
        assert ev("s.phase==='gather' && l.hunt && l.quiet===0 && l.origin.x===310")
        snap('gather')
        ev('g.fast(180)')
        assert ev("l.danger(352,-784)>.65 && l.shade===0")
        snap('flee')
        ev('g.fast(133)')
        assert ev("s.phase==='hush' && l.quiet===1 && l.shade===0 && l.hush(410,-831)>.98")
        snap('hush')
        ev('g.fast(432)')
        assert ev("s.phase==='hunter' && l.shade===1 && l.head.x<310 && l.quiet===1")
        assert ev("g.S.jellies[1].m.material.color.r<.1")
        snap('hunter')
        ev('g.fast(565)')
        assert ev("s.phase==='revive' && l.revive(375,-818)>.5")
        snap('revive')
        ev('g.fast(870)')
        assert ev("!s.active && !l.shade && !l.quiet && sounds.filter(x=>x==='visitor').length===3")
        tap('#timeOpen');tap('#lifeTab');visible();snap('dial')
        tap('#lifeRest')
        assert ev("s.quiet")
        tap('[data-tide="hunter"]')
        assert ev("timePanel.hidden && s.hunt && s.seconds===13")
        ev("g.fast(2)")
        if w==390:
            tap('#photoOpen')
            p.wait_for_function('studio.open && c.height===1080')
            n=ev('g.sim.frame')
            tap('#lensTime');visible()
            assert not p.is_visible('#sing')
            for width,height in [(844,390),(390,844)]:
                p.set_viewport_size(dict(width=width,height=height))
                p.wait_for_timeout(450);visible()
            tap('[data-tide="hunter"]')
            tap('#shutter')
            p.wait_for_function('!shutter.disabled')
            tap('#film')
            p.wait_for_function('fullPhoto.naturalWidth===1728')
            assert '夜渡り' in p.inner_text('#photoInfo'),p.inner_text('#photoInfo')
            snap('print')
            tap('#closeAlbum');tap('#endPhoto')
            assert ev('g.sim.frame')==n and ev('s.seconds===13')
        ev('g.FX.life=false;g.draw()')
        assert ev('!l.enabled && !l.shade')
        tap('#timeOpen');tap('[data-tide="hunt"]')
        ev('g.fast(30)')
        assert ev('g.FX.life && l.hunt && l.age===.5')
        ev('g.input({right:true});g.fast(52);g.input(null)')
        assert ev("Math.abs(g.S.SU.uCam.value.x-l.origin.x)>1 && l.origin.x===310")
        tap('#timeOpen');tap('#sing')
        ev('g.fast(150)')
        assert ev('g.song.sounded && l.echo.age>1.9 && l.echo.age<2.2 && !s.hunt')
        assert ev("l.answer(l.echo.x-136,l.echo.y)>.9")
        snap('choir')
        ev("g.fast(200)")
        assert ev("sounds.filter(x=>x==='whale').length===1 && sounds.filter(x=>x==='chorus').length===3")
        ev('g.warp(2);g.fast(1)')
        assert ev('l.echo.age>11')
        assert not errors,errors
        print(w,'OK')
        p.close()
    b.close()
