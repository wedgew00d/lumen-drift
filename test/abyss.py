"""星環の淵. Exercise the actual WebGL view, audio clock, lenses and travel."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,sys
url=(Path(__file__).resolve().parents[1]/'index.html').as_uri()+'?manual&hour=12#abyss'
out=Path(sys.argv[1]) if len(sys.argv)>1 else None
if out:out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--enable-unsafe-swiftshader'])
    for w,h in [(1280,720),(390,844),(320,568)]:
        touch=w!=1280
        reduced=w==320
        p=browser.new_page(viewport=dict(width=w,height=h),is_mobile=touch,has_touch=touch,
                           reduced_motion='reduce' if reduced else 'no-preference')
        p.set_default_timeout(130000)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text[:500]) if m.type=='error' else None)
        if reduced:
            p.add_init_script("""const ext=WebGL2RenderingContext.prototype.getExtension;
              WebGL2RenderingContext.prototype.getExtension=function(k){
                return k==='EXT_color_buffer_float'?null:ext.call(this,k)
              }""")
        p.goto(url);p.wait_for_function('window.__ready')
        ev=p.evaluate
        press=p.keyboard.press
        tap=p.tap if touch else p.click
        def snap(name):
            if out:p.screenshot(path=str(out/f'{w}-{name}.jpg'),quality=95)
        ev("""window.g=__game;window.a=g.abyss;window.heard=[];
          const old=DiveAudio.event;
          DiveAudio.event=e=>{if(e.t==='astral')heard.push([e.hz,a.age]);old(e)};
          g.fast(5)""")
        assert p.inner_text('#zone')=='星環の淵' and p.inner_text('#seabed')=='全景'
        assert ev("a.root.visible && a.animal.visible && g.notebook.log.found.astral===213.5")
        assert ev("!!g.flowRegion")!=reduced
        snap('entry')
        if touch:
            tap('#watch')
        else:
            ev("document.body.classList.add('clean');clean.style.opacity=0")
            snap('face')
            press('c')
        ev('g.fast(63)')
        assert ev("g.observation.focus===1 && Math.abs(g.S.SU.uCam.value.x-a.answer.x)<1")
        snap('eye')
        if touch:tap('#ping')
        else:press('q')
        ev('g.fast(14)')
        assert ev("a.age<0 && heard.length===0")
        ev('g.fast(47)')
        assert ev('heard.length===1 && a.view===0 && !!a.jet')
        snap('lit')
        ev('g.fast(126)')
        assert ev('a.view===0' if reduced else 'a.view>0 && a.view<1')
        snap('pull')
        ev('g.fast(192)')
        if reduced:
            assert ev("a.view===0 && g.observation.focus===1")
            tap('#seabed');ev('g.fast(60)')
            assert ev("g.observation.bottomFocus===1 && !g.observation.watching")
        else:
            assert ev("a.view===1 && heard.length===3")
        assert ev("g.view[0]/g.observation.zoom>=763 && Math.abs(g.S.SU.uCam.value.x-a.x)<.01")
        snap('wide')
        if w==390:
            p.set_viewport_size(dict(width=844,height=390))
            ev('g.layout();g.fast(1)')
            snap('rotated')
        ev('g.fast(137)')
        snap('arc')
        ev('g.fast(51)')
        snap('reply')
        assert ev("a.age>a.tailTime && heard.map(h=>h[0]).join()==='82.407,123.47,164.81,61.735'")
        if touch:
            tap('#logOpen');tap('#guideTab')
            assert p.inner_text('#recordName')=='星環竜'
            assert '1 / 12' in p.inner_text('#guideTab')
            tap('#revisit');ev('g.fast(61)')
            assert ev("g.observation.watching && a.age<0 && !a.view")
            tap('#jump');ev('g.fast(3)')
            assert p.inner_text('#zone')=='有光層'
            assert ev('!a.root.visible && g.S.spurLight.l.position.x===733')
        else:
            press('r')
            frame=ev('g.sim.frame')
            ev("g.day.set(1320);g.weather.set('storm');g.draw()")
            snap('moon')
            ev('g.weather.strike();g.draw()');snap('flash')
            ev('g.FX.abyss=false;g.draw()')
            assert ev('a.root.visible && !a.animal.visible')
            ev("g.FX.abyss=true;g.weather.set('clear');g.day.set(720);g.draw()")
            press('8');p.wait_for_function('studio.open && c.width===1280')
            assert int(p.input_value('#focal'))==12
            tap('#shutter');p.wait_for_function('!shutter.disabled')
            tap('#film');p.wait_for_function('fullPhoto.naturalWidth===2560')
            assert '星環の淵' in p.inner_text('#photoInfo')
            tap('#closeAlbum');tap('#endPhoto')
            assert ev('g.sim.frame')==frame and ev('heard.length===4')
            press('r');ev('g.fast(257)')
            assert ev("a.view===0 && g.observation.focus===1 && heard.length===4")
            press('q');ev('g.fast(260)')
            assert ev("a.view>.6 && heard.length>4")
            ev("g.input({left:true});g.fast(62);g.input(null)")
            assert ev('!a.view && !g.observation.focus')
            press('Shift+8');ev('g.fast(2)')
            assert ev('!a.root.visible && DiveSim.inWreck(g.sim.p)')
            ev("g.place(4320,-854);g.input({right:true,boost:true});g.fast(85);g.input(null)")
            assert ev("DiveSim.inAbyss(g.sim.p)")
            press('Shift+9');ev('g.fast(4)')
            assert ev('g.sim.p.x===4912 && g.FX.shoal && !g.studio.active')
            press('o');ev('g.fast(62)')
            assert ev('g.observation.bottomView && g.observation.bottomFocus===1')
        assert not errors,errors
        print(w,'encounter, camera, pulses, notebook and travel OK')
        p.close()
    browser.close()
