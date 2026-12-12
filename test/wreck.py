"""Exercise the eighth waterway, timed response, sediment, and camera.
Pass an optional folder to save full-size gameplay captures."""
import os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright

url=(Path(__file__).resolve().parents[1]/'index.html').as_uri()+'?manual&hour=12#wreck'
out=Path(sys.argv[1]) if len(sys.argv)>1 else None
if out:out.mkdir(parents=True,exist_ok=True)

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--enable-unsafe-swiftshader'])
    for w,h in [(1280,720),(390,844),(320,568)]:
        touch=w<1000
        p=b.new_page(viewport=dict(width=w,height=h),has_touch=touch,is_mobile=touch)
        p.set_default_timeout(125000)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text[:800]) if m.type=='error' else None)
        if w==320:
            p.add_init_script("""const ext=WebGL2RenderingContext.prototype.getExtension;
              WebGL2RenderingContext.prototype.getExtension=function(k){
                return k==='EXT_color_buffer_float'?null:ext.call(this,k)
              }""")
        p.goto(url)
        p.wait_for_function('window.__ready')
        ev=p.evaluate
        tap=p.tap if touch else p.click
        press=p.keyboard.press
        def snap(name):
            if out:p.screenshot(path=str(out/f'{w}-{name}.jpg'),quality=95)
        ev("""window.g=__game;window.wr=g.wreck;window.heard=[];
          const old=DiveAudio.event;
          DiveAudio.event=e=>{if(e.t==='wreck')heard.push([e.hz,wr.age]);old(e)};
          g.fast(42)""")
        assert p.inner_text('#zone')=='沈没船の墓場'
        assert ev("wr.root.visible && wr.animal.visible && g.notebook.log.found.lantern===213.5")
        assert ev("!DiveSim.hitBody(g.sim.p.x,g.sim.p.y) && wr.dust.height===0")
        assert ev("!!g.flowRegion")== (w!=320)
        snap('entry')
        if touch:
            tap('#watch')
        else:
            ev("document.body.classList.add('clean');clean.style.opacity=0")
            snap('wide')
            press('c')
        ev('g.fast(64)')
        assert ev('g.observation.watching && Math.abs(g.S.SU.uCam.value.x-wr.animal.position.x)<1')
        snap('watch')
        start=ev('wr.animal.position.y')
        if touch:tap('#ping')
        else:press('q')
        ev('g.fast(26)')
        print('incident',w,ev('[wr.age,wr.dust.height,heard]'))
        assert ev('heard.length===0 && wr.dust.height>0')
        ev('g.fast(69)')
        assert ev('heard.length>=1 && wr.jet!==null && wr.awake>.42')
        assert ev('wr.animal.position.y')>start+9
        snap('call')
        ev('g.fast(34)')
        snap('rise')
        ev('g.fast(24)')
        assert ev('heard.map(n=>n[0])')==[146.83,220,329.63]
        assert ev('wr.dust.height>.025')
        if touch:
            if w==390:
                p.set_viewport_size(dict(width=844,height=390))
                ev('g.layout();g.fast(2)')
                snap('rotated')
            tap('#logOpen');tap('#guideTab')
            assert p.inner_text('#recordName')=='灯籠ダコ'
            assert '1 / 13' in p.inner_text('#guideTab')
            tap('#revisit');ev('g.fast(64)')
            assert ev('g.observation.watching && wr.age<0')
            tap('#jump');ev('g.fast(3)')
            assert p.inner_text('#zone')=='星環の淵' and ev('!wr.root.visible')
            tap('#jump');ev('g.fast(3)')
            assert p.inner_text('#zone')=='有光層' and ev('!wr.root.visible')
        else:
            ev('g.fast(360)')
            assert ev('heard.length===3 && wr.dust.height<.01 && !wr.jet')
            press('r')
            before=ev('g.sim.frame')
            ev("g.day.set(1320);g.weather.set('storm');g.draw()")
            snap('moon')
            ev('g.weather.strike();g.draw()')
            snap('flash')
            assert ev('g.sim.frame')==before
            ev("g.FX.wreck=false;g.draw()")
            assert ev('!wr.animal.visible && wr.root.visible')
            ev("g.FX.wreck=true;g.weather.set('clear');g.day.set(720);g.draw()")
            press('8')
            p.wait_for_function('studio.open && c.width===1280')
            tap('#shutter');p.wait_for_function('!shutter.disabled')
            tap('#film');p.wait_for_function('fullPhoto.naturalWidth===2560')
            assert '沈没船の墓場' in p.inner_text('#photoInfo')
            tap('#closeAlbum');tap('#endPhoto')
            assert ev('g.sim.frame')==before
            press('7')
            ev('g.place(3370,-854);g.input({right:true,boost:true});g.fast(152);g.input(null)')
            assert ev('DiveSim.inWreck(g.sim.p) && !g.observation.watching && g.sim.p.x>3690')
            ev('g.place(3866,-853);g.input({up:true,boost:true});g.fast(56);g.input(null)')
            assert ev('g.sim.p.y> -766')
            press('Shift+8');ev('g.fast(5)')
            assert ev("g.sim.p.x===3776 && !g.studio.active")
        assert not errors,errors
        print(w,'navigation, arm response, sound and sediment OK')
        p.close()
    b.close()
