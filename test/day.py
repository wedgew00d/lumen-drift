"""Same-frame lighting checks and time controls on a real WebGL canvas.
Pass an output directory to capture the four times of day and the dial."""
from pathlib import Path
import os,sys
from playwright.sync_api import sync_playwright

url=(Path(__file__).resolve().parents[1]/'index.html').as_uri()+'?manual'
out=Path(sys.argv[1]) if len(sys.argv)>1 else None
if out:out.mkdir(parents=True,exist_ok=True)
hours=['06:00','12:00','18:00','22:00']
names=['dawn','noon','dusk','moon']
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--enable-unsafe-swiftshader'])
    for mobile in (False,True):
        w,h=(390,844) if mobile else (1280,720)
        p=browser.new_page(viewport=dict(width=w,height=h),has_touch=mobile,is_mobile=mobile)
        errors=[]
        p.on('pageerror',lambda e: errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text[:450]) if m.type=='error' else None)
        p.set_default_timeout(120000)
        tap=p.tap if mobile else p.click
        ev=p.evaluate
        def snap(name):
            if out:p.screenshot(path=str(out/(name+'.jpg')),quality=92)
        def click_time(i):
            tap('#skies button[data-sky="'+str(i)+'"]')
            assert p.inner_text('#dialHour')==hours[i]
            assert ev("g.day.mode==='fixed'")
        p.goto(url+'&hour=6#shallow')
        p.wait_for_function('window.__ready')
        ev('window.g=__game;g.fast(54)')
        assert ev('g.day.minutes===360') and p.inner_text('#zone')=='有光層'
        tap('#hold')
        tap('#timeOpen')
        snap('portrait' if mobile else 'dial')
        if mobile:
            # The dial should sit below the water on a tall screen.
            assert ev('timePanel.getBoundingClientRect().top>=view.getBoundingClientRect().bottom')
            click_time(3)
            tap('#closeTime')
            tap('#photoOpen')
            p.wait_for_function('c.height===1080')
            tap('#lensTime')
            click_time(2)
            snap('finder')
            for w,h in [(320,568),(568,320),(844,390)]:
                p.set_viewport_size(dict(width=w,height=h))
                p.wait_for_timeout(230)
                assert ev("""[...timePanel.querySelectorAll('button,input')].filter(el=>el.getClientRects().length).every(el=>{
                  const b=el.getBoundingClientRect();
                  return el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
                })""")
            tap('#closeTime')
            tap('#shutter')
            p.wait_for_function('!shutter.disabled')
            tap('#film')
            p.wait_for_function('fullPhoto.naturalWidth===1728')
            assert '18:00' in p.inner_text('#photoInfo')
            tap('#closeAlbum')
            tap('#endPhoto')
            assert ev('g.sim.frame===54&&g.day.minutes===1080')
            tap('#timeOpen')
            tap('[data-cycle="fast"]')
            tap('#closeTime')
            ev('g.fast(60)')
            assert p.inner_text('#timeOpen b')=='19:00'
            print('Touch, portrait, rotation, camera and album OK')
        else:
            for i in range(4):
                click_time(i)
                ev('g.draw()')
                assert ev('g.sim.frame')==54
            tap('[data-cycle="classic"]')
            ev('g.draw()')
            assert ev('!g.S.SU.seaLife.value.w')
            tap('[data-cycle="auto"]')
            tap('#closeTime')
            ev('g.fast(60)')
            assert ev('Math.abs(g.day.minutes-1324)<1e-6')
            p.keyboard.press(']')
            assert ev('g.day.minutes===360')
            p.keyboard.press('[')
            assert ev('g.day.minutes===1320')
            tap('#timeOpen')
            ev("timeSlider.value=720;timeSlider.dispatchEvent(new Event('input'))")
            p.keyboard.press('Escape')
            assert ev("g.day.minutes===720 && timePanel.hidden && g.day.mode==='fixed'")
            ev("document.body.classList.add('clean');clean.style.opacity=0")
            for i,area in [(0,'shallow'),(4,'whale'),(2,'jelly'),(1,'rift'),(3,'coral'),(5,'vents'),(6,'geode')]:
                ev('i=>{g.warp(i);g.fast(54)}',i)
                if i in (2,4):
                    p.keyboard.press('0' if i==4 else 'c')
                    ev('g.fast(64)')
                p.keyboard.press('r')
                n=ev('g.sim.frame')
                # Read 32 x 18 samples before WebGL clears the back buffer.
                frames=[]
                for hour,name in zip([360,720,1080,1320],names):
                    frames.append(ev("""v=>{
                      g.day.set(v);g.draw();
                      const a=document.createElement('canvas');a.width=32;a.height=18;
                      const ctx=a.getContext('2d');ctx.drawImage(c,0,0,32,18);
                      return [...ctx.getImageData(0,0,32,18).data].filter((v,i)=>i%4!==3)
                    }""",hour))
                    if i in (0,4,2):snap(area+'-'+name)
                delta=[round(sum(abs(a-b) for a,b in zip(f,frames[1]))/len(f),2) for f in frames]
                print(area,'mean RGB difference vs noon',delta,flush=True)
                assert ev('g.sim.frame')==n
                assert min(delta[0],delta[2],delta[3])>.15
                assert all(max(f)>85 for f in frames)
                if i==0:assert delta[2]>15 and delta[3]>15
            print('All areas, old lighting, keyboard and identical-frame timing OK')
        assert not errors,errors
        p.close()
    browser.close()
