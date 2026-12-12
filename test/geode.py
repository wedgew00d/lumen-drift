"""Moonbow geode, siphon, crystal chimes, journal and no-float fallback."""
import os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright

url=(Path(__file__).resolve().parents[1]/'index.html').as_uri()+'?manual#moon'
out=Path(sys.argv[1]) if len(sys.argv)>1 else None
if out:out.mkdir(parents=True,exist_ok=True)

# Sample the field in world units just ahead of the paired jets. Compare
# equal-time active and disabled updates from rest without the diver's pulse.
measure="""hz=>{
  const T=THREE,Z=DiveSim,g=__game;
  const r=new T.WebGLRenderer(),rect={value:new T.Vector4()};
  const water=spawnCurrent(T,r,Z,new T.Scene(),rect,false);
  const rt=new T.WebGLRenderTarget(7,7),scene=new T.Scene();
  const camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const u={field:{value:null},flowRect:rect,pos:{value:new T.Vector2()}};
  const mat=new T.ShaderMaterial({
    depthWrite:false,depthTest:false,uniforms:u,
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:Z.fieldUV+`
      uniform sampler2D field;
      uniform vec2 pos;
      void main(){
        vec2 uv=swimUV(pos+(gl_FragCoord.xy-3.5)*1.6);
        gl_FragColor=vec4(.5+texture2D(field,uv).xy/160.,0.,1.);
      }`
  });
  scene.add(new T.Mesh(new T.PlaneGeometry(2,2),mat));
  water.flow.follow(3000,-818);
  const {a}=g.geode.jets;
  u.pos.value.set(a.x-6,a.y-3);
  function read(){
    u.field.value=water.flow.vel;
    const bytes=new Uint8Array(7*7*4);
    r.setRenderTarget(rt);r.render(scene,camera);
    r.readRenderTargetPixels(rt,0,0,7,7,bytes);
    return bytes.filter((_,i)=>i%4===0).reduce((v,x)=>v+x-128,0)*160/(255*49);
  }
  const p={x:2920,y:-854,face:1,spd:0};
  const tick=(t,j)=>water.tick(t,p,{x:400,y:-850},true,j,null);
  tick(0,null);
  const flat=read();
  for(let j=1;j<=hz/4;j++)tick(j/hz,g.geode.jets);
  const left=read();
  r.dispose();return {flat,left};
}"""

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--enable-unsafe-swiftshader'])
    for w,h in [(390,844),(320,568),(844,390),(1152,648)]:
        touch=w<1000
        p=b.new_page(viewport=dict(width=w,height=h),has_touch=touch,is_mobile=touch,reduced_motion='reduce')
        p.set_default_timeout(80000)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        if w==320:
            p.add_init_script("""const original=WebGL2RenderingContext.prototype.getExtension;
               WebGL2RenderingContext.prototype.getExtension=function(k){
                return k==='EXT_color_buffer_float'?null:original.call(this,k);
               }""")
        p.goto(url)
        ev=p.evaluate
        act=p.tap if touch else p.click
        def snap(name):
            if out:p.screenshot(path=str(out/f'{w}-{name}.jpg'),quality=93)
        ev("""()=>{
          window.g=__game;window.n=g.geode;window.notes=[];
          const old=DiveAudio.event;
          DiveAudio.event=e=>{if(e.t==='prism')notes.push([g.sim.frame/60,e.hz]);old(e)};
          g.fast(6);
        }""")
        assert p.inner_text('#zone')=='月虹の晶洞' and ev('n.root.visible && n.pod.visible')
        assert ev('g.notebook.log.found.nautilus===213.5')
        if w==320:assert p.inner_text('#flow')=='流体 非対応'
        snap('initial')
        act('#watch')
        ev('g.fast(60)')
        assert ev('g.observation.focus===1')
        act('#ping')
        delay=ev('n.arrival-g.sim.frame/60')
        assert 0<delay<1.76
        ev('n=>g.fast(n)',int(delay*60))
        assert ev('notes.length===0')
        ev('g.fast(27)')
        assert ev('notes.length===1&&n.age>.42&&n.age<.47')
        ev('g.fast(23)')
        assert ev('n.beat>.98 && n.jets.a.z< -250 && notes.length===2')
        if not touch:
            for hz in [20,60]:
                sample=ev(measure,hz)
                print('field',hz,sample)
                assert abs(sample['flat'])<.8 and sample['left']< -3
        ev('g.fast(79)')
        assert ev('notes.length===5 && n.answer.z>1')
        for (tm,hz),offset in zip(ev('notes'),[.02,.48,.96,1.62,2.08]):
            assert abs(tm-ev('n.arrival')-offset)<.017
        snap('reply')
        if touch:
            act('#logOpen');act('#guideTab')
            assert p.inner_text('#recordName')=='月虹オウムガイ'
            snap('journal')
            act('#seeOther');snap('map')
            act('#seeOther');act('#revisit')
            assert ev('g.observation.watching && !isFinite(n.arrival)')
            act('#jump');ev('g.step(1)')
            assert p.inner_text('#zone')=='沈没船の墓場'
            act('#jump');ev('g.step(1)')
            assert p.inner_text('#zone')=='星環の淵'
            act('#jump');ev('g.step(1)')
            assert p.inner_text('#zone')=='有光層'
            act('#fxBtn');p.get_by_text('月虹の晶洞',exact=True).last.tap()
            ev('g.step(1)')
            assert p.inner_text('#zone')=='月虹の晶洞'
        else:
            press=p.keyboard.press
            press('h');press('r')
            frame=ev('g.sim.frame')
            def frozen():
                return ev('()=>{g.draw();return document.getElementById("c").toDataURL()}')
            reference=frozen()
            press('e')
            assert frozen()!=reference and ev('!n.pod.visible')
            snap('off')
            press('e')
            assert frozen()==reference and ev('g.sim.frame')==frame
            snap('on')
            press('6');ev('g.fast(8)')
            assert ev('!n.root.visible && g.vents.group.visible && g.S.fanLight.l.color.g<.3')
            ev('g.input({right:true,boost:true});g.fast(301);g.input(null)')
            assert ev('DiveSim.inGeode(g.sim.p)')
            ev('g.input({left:true,boost:true});g.fast(288);g.input(null)')
            assert ev('DiveSim.inVents(g.sim.p)')
            press('7');ev('g.step(1)')
            assert ev('DiveSim.inGeode(g.sim.p)')
        print(w,'OK',round(delay,3))
        assert not errors,errors
        p.close()
    b.close()
