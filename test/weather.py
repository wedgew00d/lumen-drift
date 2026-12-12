"""Exercise the weather dial, photo metadata, flash controls and actual WebGL imagery.
Optional argument: folder for full same-frame captures."""
from pathlib import Path
import os, sys
from playwright.sync_api import sync_playwright

url=(Path(__file__).resolve().parents[1]/'index.html').as_uri()+'?manual'
out=Path(sys.argv[1]) if len(sys.argv)>1 else None
if out: out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--enable-unsafe-swiftshader'])
    for phone in (True,False):
        width,height=(390,844) if phone else (1280,720)
        p=b.new_page(viewport=dict(width=width,height=height),has_touch=phone,is_mobile=phone)
        p.set_default_timeout(150000)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text[:450]) if m.type=='error' else None)
        ev=p.evaluate
        tap=p.tap if phone else p.click
        def snap(name):
            if out:p.screenshot(path=str(out/(name+'.jpg')),quality=95)
        def load(query):
            p.goto(url+query)
            p.wait_for_function('window.__ready')
            ev('window.g=__game;window.w=g.weather;g.fast(54)')
        def visible():
            assert ev("""[...timePanel.querySelectorAll('button,input')].filter(el=>el.getClientRects().length)
              .every(el=>{const b=el.getBoundingClientRect();
                return el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))})""")
        load('&hour=18&weather=rain#shallow')
        assert ev("w.mode==='rain' && g.S.SU.storm.value.y>0")
        tap('#hold')
        tap('#timeOpen')
        visible()
        snap('portrait' if phone else 'dial')
        tap('#clockTab')
        tap('#skies [data-sky="1"]')
        assert ev("w.mode==='rain' && g.day.minutes===720")
        tap('#weatherTab')
        tap('#frontAuto')
        assert ev('w.automatic')
        tap('#frontAuto')
        assert ev("w.mode==='clear'")
        tap('#weatherPresets [data-weather="storm"]')
        assert ev("g.day.minutes===720 && g.sim.frame===54 && DiveAudio.ready")
        if phone:
            tap('#flashToggle')
            assert ev('!w.bolts && fireFlash.disabled')
            load('&weather=storm&hour=18')
            assert ev('!w.bolts && g.observation.schoolView')
            tap('#photoOpen')
            p.wait_for_function('studio.open && c.height===1080')
            tap('#lensTime')
            tap('#flashToggle')
            for width,height in [(320,568),(568,320),(844,390),(390,844)]:
                p.set_viewport_size(dict(width=width,height=height))
                p.wait_for_timeout(350)
                visible()
            snap('finder')
            tap('#fireFlash')
            assert ev('timePanel.hidden && w.state.flash===1 && g.sim.frame===54')
            tap('#shutter')
            p.wait_for_function('!shutter.disabled')
            tap('#film')
            p.wait_for_function('fullPhoto.naturalWidth===1728')
            assert '18:00　嵐・雷光' in p.inner_text('#photoInfo')
            tap('#closeAlbum')
            tap('#endPhoto')
            assert ev('g.sim.frame===54')
            print('Touch, rotation, flash preference, photo freeze, print and album OK')
            p.emulate_media(reduced_motion='reduce')
            p.add_init_script("""const ext=WebGL2RenderingContext.prototype.getExtension;
                WebGL2RenderingContext.prototype.getExtension=function(id){
                  return id==='EXT_color_buffer_float'?null:ext.call(this,id)
                }""")
            load('&weather=storm#shallow')
            assert ev('!w.bolts && !w.strike() && !g.flowRegion && g.S.SU.storm.value.z===1')
            print('Reduced motion and non-float fallback OK')
        else:
            tap('#clockTab')
            tap('[data-cycle="classic"]')
            assert ev('w.state.wind===0')
            tap('#weatherTab')
            tap('[data-weather="cloud"]')
            p.keyboard.press('Escape')
            p.keyboard.press('/')
            assert ev("w.mode==='rain' && g.day.light.enabled && timePanel.hidden")
            ev("""window.rolls=0;const old=DiveAudio.event;
              DiveAudio.event=e=>{if(e.t==='thunder')rolls++;old(e)};
              document.body.classList.add('clean');clean.style.opacity=0""")
            for i,area in [(0,'shallow'),(4,'whale'),(2,'jelly'),(1,'rift'),
                           (3,'coral'),(5,'vents'),(6,'geode'),(7,'wreck'),(8,'abyss')]:
                ev("""i=>{w.set('clear');for(let j=0;!w.ready&&j<270;j++)w.step();
                    g.warp(i);g.fast(54)}""",i)
                if i in (4,2):
                    p.keyboard.press('0' if i==4 else 'c')
                    ev('g.fast(64)')
                p.keyboard.press('r')
                frame=ev('g.sim.frame')
                before=ev('rolls')
                frames=[]
                modes=['clear','cloud','rain','storm','flash'] if i in (0,4,2) else ['storm','flash']
                for mode in modes:
                    frames.append(ev("""mode=>{
                      if(mode==='flash'){if(!w.strike())throw Error('cooldown')}else w.set(mode);
                      g.draw();
                      const a=document.createElement('canvas');a.width=64;a.height=36;
                      const ctx=a.getContext('2d');ctx.drawImage(c,0,0,64,36);
                      return [...ctx.getImageData(0,0,64,36).data].filter((v,i)=>i%4!==3)
                    }""",mode))
                    if len(modes)>2:snap(area+'-'+mode)
                diff=[round(sum(abs(a-b) for a,b in zip(x,y))/len(x),3) for x,y in zip(frames,frames[1:])]
                print(area,'adjacent mean RGB differences',diff)
                assert ev('g.sim.frame')==frame and ev('rolls')==before
                assert ev('w.state.flash===1 && !w.strike()')
                assert all(max(x)>85 for x in frames)
                if i==0:assert min(diff)>1
                if i==4:assert diff[3]>8
                if i==2:assert diff[3]>.5
                assert diff[-1]>.12
                ev('g.fast(40)')
                assert ev('rolls')==before+1
            print('Classic, keyboard, weather transitions, backlight and delayed sound OK')
        assert not errors,errors
        p.close()
    b.close()
