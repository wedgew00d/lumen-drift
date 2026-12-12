"""Check the flock camera, acoustic reply, chart and live whale avoidance."""
import os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright

url=(Path(__file__).resolve().parents[1]/'index.html').as_uri()+'?manual'
out=Path(sys.argv[1]) if len(sys.argv)>1 else None
if out:out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--enable-unsafe-swiftshader'])
    for w,h in [(320,568),(844,390),(390,844),(568,320),(1152,648)]:
        touch=w<1000
        p=b.new_page(viewport=dict(width=w,height=h),has_touch=touch,is_mobile=touch,reduced_motion='reduce')
        p.set_default_timeout(85000)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text[:300]) if m.type=='error' else None)
        if w==320:
            p.add_init_script("""const original=WebGL2RenderingContext.prototype.getExtension;
               WebGL2RenderingContext.prototype.getExtension=function(k){
                return k==='EXT_color_buffer_float'?null:original.call(this,k);
               }""")
        p.goto(url)
        ev=p.evaluate
        act=p.tap if touch else p.click
        press=p.keyboard.press
        def snap(name):
            if out:p.screenshot(path=str(out/f'{w}-{name}.jpg'),quality=93)
        ev("""()=>{
          window.g=__game;window.m=g.school.model;window.events=[];
          const old=DiveAudio.event;
          DiveAudio.event=e=>{if(e.t==='weave')events.push(e.closing);old(e)};
          g.fast(48);
          // At this pose a degenerate basalt facet used to leave 2,906
          // black pixels at the right edge after depth blur on SwiftShader.
          if(innerWidth===1152){
            const gl=document.getElementById('c').getContext('webgl2');
            const pixels=new Uint8Array(128*110*4);
            gl.readPixels(1024,152,128,110,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
            let dark=0;
            for(let i=0;i<pixels.length;i+=4)
              if(pixels[i]+pixels[i+1]+pixels[i+2]===0)dark++;
            if(dark>100)throw Error('Black patch at right edge: '+dark);
          }
          g.fast(34);
        }""")
        assert ev("g.observation.schoolFocus===1 && g.school.root.visible && m.fish.length===384")
        assert ev('g.notebook.log.found.weaver===213.5')
        assert ev('g.school.root.children.every(c=>c.geometry.instanceCount===384)')
        if w==320:assert p.inner_text('#flow')=='流体 非対応'
        snap('entry')
        hit=ev("""()=>Array.from(document.querySelectorAll('nav button')).filter(el=>{
            const r=el.getBoundingClientRect();
            return r.left<0||r.right>innerWidth||r.bottom>innerHeight||
              el!==document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
          }).map(e=>e.id)""")
        assert not hit,(w,hit)
        act('#ping')
        ev('g.fast(24)')
        assert ev('m.reached>0&&m.reached<160')
        ev('g.fast(86)')
        assert ev('m.reached>350&&m.fish.filter(f=>f.split>.5).length>300')
        snap('split')
        if not touch:
            press('h');press('r')
            frame=ev('g.sim.frame')
            def still():
                return ev('()=>{g.draw();return document.getElementById("c").toDataURL()}')
            image=still()
            snap('on')
            press('9')
            assert still()!=image and ev('!g.school.root.visible')
            snap('off')
            press('9')
            assert still()==image and frame==ev('g.sim.frame')
            press('r');press('h')
        ev('g.fast(245)')
        assert ev('m.fish.every(f=>!f.split)') and ev('events')==[False,True]
        act('#logOpen');act('#guideTab')
        assert p.inner_text('#recordName')=='星織イワシ'
        assert '2 / 11' in p.inner_text('#guideTab')
        snap('plate')
        act('#revisit')
        assert ev('g.observation.schoolView&&m.reached===0')
        act('#watch');ev('g.fast(60)')
        assert ev('g.observation.focus===1&&!g.observation.schoolFocus')
        act('#school');ev('g.fast(56)')
        assert ev('g.observation.schoolFocus===1&&!g.observation.focus')
        if not touch:
            # A full orbit, with an actual whale, at the simulation rate.
            sample=ev("""()=>{
              const a=shoalModel(DiveSim),p=g.sim.p;
              let closest=999,near=0,dry=0;
              for(let i=0;i<3300;i++){
                const body=g.whale.clearance(i/60);
                if(i%400===90)a.pulse(1550,-853,{x:1550,y:-837});
                a.step(p,body);
                if(i%5===0)for(const f of a.fish){
                  if(f.alert>.1)near++;
                  if(DiveSim.solid(f.x,f.y))dry++;
                  if(f.alert<.01)continue;
                  for(const b of body)closest=Math.min(closest,
                      Math.hypot(f.x-b.x,f.y-b.y,f.z-b.z)-b.r);
                }
              }
              return {closest,near,dry};
            }""")
            print('orbit',sample)
            assert sample['dry']==0 and sample['near']>1000 and sample['closest']>0
            press('0');ev('g.fast(55)')
            assert not ev('g.observation.schoolView')
            press('0');ev('g.fast(55)')
            assert ev('g.observation.schoolView')
        ev('g.input({right:true});g.fast(55);g.input(null)')
        assert ev('!g.observation.schoolView&&!g.observation.schoolFocus')
        act('#jump');ev('g.step(1)')
        assert p.inner_text('#zone')=='黒煙の庭' and not p.is_visible('#school')
        assert ev('!g.school.root.visible && m.time===0')
        assert not errors,errors
        print(w,'OK')
        p.close()
    b.close()
