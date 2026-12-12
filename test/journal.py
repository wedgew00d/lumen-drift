"""Play the actual journal with mouse, keyboard and touch, then reload."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os, sys

out=Path(sys.argv[1]) if len(sys.argv)>1 else None
if out:out.mkdir(parents=True,exist_ok=True)
url=(Path(__file__).resolve().parents[1]/'index.html').as_uri()+'#vents'
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--enable-unsafe-swiftshader'])
    for touch in [False,True]:
        w,h=(667,375) if touch else (1200,710)
        p=b.new_page(viewport=dict(width=w,height=h),has_touch=touch,is_mobile=touch,reduced_motion='reduce')
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        p.add_init_script('''(()=>{
            const raf=requestAnimationFrame.bind(window);
            window.requestAnimationFrame=fn=>{
                if(fn.name==='loop'){window.advance=fn;return 1;}
                return raf(fn);
            };
        })()''')
        p.goto(url)
        ev=p.evaluate
        act=p.tap if touch else p.click
        press=p.keyboard.press
        assert ev("window.__ready && !!window.advance"),errors
        def pick(i):
            el=p.locator('#rail button').nth(i)
            el.tap() if touch else el.click()
        def check():
            problems=ev("""['journal','rail','recordName','revisit','bookClose','guideTab','bookArt'].filter(id=>{
              const el=document.getElementById(id),b=el.getBoundingClientRect();
              return !(b.left>=-1&&b.right<=innerWidth+1&&b.top>=-1&&b.bottom<=innerHeight+1&&
                b.height>12&&el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1);
            }).map(id=>{
              const el=document.getElementById(id);
              return [id,el.getBoundingClientRect(),el.clientWidth,el.scrollWidth,el.clientHeight,el.scrollHeight];
            })""")
            assert not problems,(p.viewport_size,problems,errors)
        def snap(name):
            check()
            if out:p.screenshot(path=str(out/(name+'.jpg')),quality=93)
        ev('window.startAt=performance.now();advance(startAt);advance(startAt+100)')
        assert ev('Object.keys(__game.notebook.log.found).length>=1')
        assert ev('''()=>{
          const a=logOpen.getBoundingClientRect();
          return Array.from(document.querySelectorAll('#frame button:not(#logOpen)')).every(b=>{
            const k=b.getBoundingClientRect();
            return !k.width||a.right<=k.left||k.right<=a.left||a.bottom<=k.top||k.bottom<=a.top;
          });
        }''')
        act('#logOpen')
        before=ev('__game.sim.frame')
        ev('advance(startAt+500);advance(startAt+800)')
        assert before==ev('__game.sim.frame')
        assert '1 / 9' in p.inner_text('#atlasTab')
        act('#guideTab')
        pick(2)
        assert '未発見' in p.inner_text('#recordName') and '観察' in p.inner_text('#recordNote')
        act('#seeOther')
        assert p.inner_text('#recordName')=='無光層'
        act('#enlarge')
        assert ev('journal.classList.contains("zoom")')
        if not touch:
            rect=p.locator('#bookArt').bounding_box()
            pt=rect['x']+rect['width']*.5,rect['y']+rect['height']*.5
            img=ev('bookArt.toDataURL()')
            p.mouse.move(*pt);p.mouse.down();p.mouse.move(pt[0]-86,pt[1]+36);p.mouse.up()
            assert img!=ev('bookArt.toDataURL()')
        act('#locate')
        assert p.inner_text('#recordName')=='黒煙の庭'
        if touch:
            for width,height in [(844,390),(390,844),(320,568),(568,320)]:
                p.set_viewport_size(dict(width=width,height=height))
                act('#guideTab');pick(7);check()
                act('#atlasTab');check()
            # At small widths the compact atlas staggers the nine labels.
            # Tap the rendered text positions, independent of the zoom/grid math.
            p.set_viewport_size(dict(width=320,height=568))
            ev('''window.labels={};const original=CanvasRenderingContext2D.prototype.fillText;
               CanvasRenderingContext2D.prototype.fillText=function(s,x,y,...args){
                 if(this.canvas===bookArt)labels[s]=[x,y];
                 return original.call(this,s,x,y,...args);
               };void 0;''')
            for i,label in enumerate(['浅瀬','薄明層','無光層','星灯洞','大空洞','黒煙の庭','晶洞','沈没船','星環の淵']):
                act('#locate')
                point=ev('s=>labels[s]',label)
                assert point,label
                box=p.locator('#bookArt').bounding_box()
                p.touchscreen.tap(box['x']+point[0],box['y']+point[1])
                assert p.inner_text('#recordName')==ev('i=>DiveLog.places[i][0]',i)
            pick(4);act('#revisit')
            ev('advance(startAt+900)')
            assert ev('DiveSim.inBasin(__game.sim.p)')
            act('#seabed')
            ev('__game.fast(46)')
            act('#logOpen');act('#guideTab');pick(5)
            assert p.inner_text('#recordName')=='発光ポリプ'
            act('#revisit')
            assert ev('__game.observation.bottomView')
        else:
            press('ArrowRight')
            assert p.inner_text('#recordName')=='月虹の晶洞'
            press('ArrowRight')
            assert p.inner_text('#recordName')=='沈没船の墓場'
            press('ArrowRight')
            assert p.inner_text('#recordName')=='星環の淵'
            press('ArrowRight')
            assert p.inner_text('#recordName')=='浅瀬'
            press('Escape')
            ev('advance(startAt+900)')
            assert ev('__game.sim.frame')>before
            press('r');press('z');press('r');press('z')
            assert p.inner_text('#hold')=='再生'
            press('r')
            press('Shift+8');ev('__game.fast(8)')
            assert ev('DiveSim.inWreck(__game.sim.p)')
            press('Shift+9');ev('__game.fast(8)')
            assert ev('DiveSim.inAbyss(__game.sim.p)')
            for n in '712345':
                press(n);ev('__game.fast(8)')
            assert ev('__game.notebook.log.found.polyp===undefined')
            press('o');ev('__game.fast(60)')
            ev('__game.input({right:true,boost:true});__game.fast(304);__game.input(null);__game.fast(60)')
            act('#logOpen')
            assert '9 / 9' in p.inner_text('#atlasTab')
            assert '12 / 13' in p.inner_text('#guideTab')
            snap('chart')
            # The whale plate is also a shortcut to the guide.
            rect=p.locator('#bookArt').bounding_box()
            factor=min((rect['width']-18)/5820,(rect['height']-55)/1044)
            p.mouse.click(rect['x']+rect['width']*.5-1424*factor,rect['y']+rect['height']*.5-328*factor)
            assert p.inner_text('#recordName')=='星鯨'
            for i in range(12):
                pick(i)
                assert p.inner_text('#recordName')==ev('i=>DiveLog.kinds[i][2]',i)
                if i==8:snap('nautilus')
                if i==9:snap('weaver')
                if i==10:snap('lantern')
                if i==11:snap('astral')
                if i in (2,4):snap(['','','jelly','','whale'][i])
            # A preview of the silence alone must not unlock the visitor.
            press('Escape')
            ev("__game.warp(2);__game.tide.choose('hush');__game.fast(2)")
            assert ev('__game.notebook.log.found.hunter===undefined')
            ev("__game.tide.choose('hunter');__game.fast(2)")
            act('#logOpen');act('#guideTab');pick(12)
            assert '13 / 13' in p.inner_text('#guideTab')
            assert p.inner_text('#recordName')=='夜渡り'
            snap('hunter')
            act('#revisit')
            assert ev("__game.tide.hunt && __game.tide.seconds===0")
            act('#logOpen');act('#guideTab')
            pick(2);act('#revisit')
            assert ev('__game.observation.watching && DiveLog.region(DiveSim,__game.sim.p)===2')
            act('#logOpen')
            data=ev('localStorage.getItem(DiveLog.key)')
            p.reload()
            assert ev('localStorage.getItem(DiveLog.key)')==data
            press('z')
            assert '13 / 13' in p.inner_text('#guideTab')
            assert ev('s=>JSON.parse(s).track===JSON.parse(localStorage.getItem(DiveLog.key)).track',data)
        assert not errors,errors
        print('touch' if touch else 'keyboard/mouse','OK')
        p.close()
    b.close()
