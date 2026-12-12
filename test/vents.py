"""Check the three sources, response timing, comparison controls and return route."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,sys

out=Path(sys.argv[1]) if len(sys.argv)>1 else None
if out:out.mkdir(exist_ok=True,parents=True)
url=(Path(__file__).resolve().parents[1]/'index.html').as_uri()+'?manual#vents'

# Read a 7x7 patch above each mouth from the actual velocity field.
measure="""hz=>{
  const T=THREE,Z=DiveSim,g=__game,r=new T.WebGLRenderer();
  const rect={value:new T.Vector4()},water=spawnCurrent(T,r,Z,new T.Scene(),rect,false);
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
        vec2 uv=swimUV(pos+(gl_FragCoord.xy-3.5)*1.4);
        float speed=texture2D(field,uv).y;
        gl_FragColor=vec4(.5+speed/160.,0.,0.,1.);
      }`
  });
  scene.add(new T.Mesh(new T.PlaneGeometry(2,2),mat));
  water.flow.follow(2296,-854);
  const v=g.vents;
  const sources=v.update(0,216,384,true,false);
  function scan(){
    u.field.value=water.flow.vel;
    return sources.map(j=>{
      u.pos.value.set(j.x,j.y+19);
      const bytes=new Uint8Array(7*7*4);
      r.setRenderTarget(rt);r.render(scene,camera);
      r.readRenderTargetPixels(rt,0,0,7,7,bytes);
      return bytes.filter((_,i)=>i%4===0).reduce((a,b)=>a+b-128,0)*160/(255*49);
    });
  }
  const p={x:2222,y:-854,face:1,spd:0};
  const tick=(t,input)=>water.tick(t,p,{x:411,y:-850},true,null,input);
  tick(0,null);
  const still=scan();
  for(let i=1;i<=hz;i++){
    const t=i/hz;
    tick(t,v.update(t,216,384,true,false));
  }
  const up=scan();
  const off=v.update(1,216,384,false,false);
  r.dispose();
  return {still,up,noForce:off===null};
}"""
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--enable-unsafe-swiftshader'])
    errors=[]
    for w,h in [(960,540),(844,390),(390,844),(320,568)]:
        touch=w!=960
        p=b.new_page(viewport=dict(width=w,height=h),is_mobile=touch,has_touch=touch)
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        p.goto(url)
        p.wait_for_function("window.__ready")
        act=p.tap if touch else p.click
        p.evaluate("""()=>{
          window.heard=0;
          const event=DiveAudio.event;
          DiveAudio.event=e=>{if(e.t==='vent')heard++;event(e)};
          __game.fast(15);
        }""")
        assert p.inner_text('#zone')=='黒煙の庭' and not p.is_visible('#seabed')
        if not touch:
            for hz in (20,60):
                d=p.evaluate(measure,hz)
                print(hz,d)
                assert d['noForce'] and max(map(abs,d['still']))<1 and min(d['up'])>1
            p.keyboard.press('6')
            p.keyboard.press('h')
            p.evaluate("document.querySelector('#clean').style.opacity=0")
            for i in range(26):p.evaluate('__game.step(3)')
            p.keyboard.press('r')
            frame=p.evaluate('__game.sim.frame')
            def shot():
                p.evaluate('__game.draw()')
                return p.screenshot(type='jpeg',quality=96)
            on=shot()
            p.keyboard.press('x')
            off=shot()
            assert off!=on and p.evaluate('!__game.vents.clouds.visible && !__game.vents.lens.hotWater.value')
            p.keyboard.press('x')
            assert shot()==on and frame==p.evaluate('__game.sim.frame')
            if out:
                (out/'vents-on.jpg').write_bytes(on)
                (out/'vents-off.jpg').write_bytes(off)
            p.keyboard.press('r')
            p.keyboard.press('c')
        else:
            if out:p.screenshot(path=str(out/f'{w}-entry.jpg'))
            act('#watch')
        p.evaluate('__game.fast(58)')
        assert p.evaluate('__game.observation.focus===1')
        if touch:act('#ping')
        else:p.keyboard.press('q')
        assert p.evaluate('__game.vents.arrival.x<__game.vents.arrival.y && __game.vents.arrival.z<0')
        p.evaluate('__game.fast(35)')
        assert p.evaluate('heard===0')
        p.evaluate('__game.fast(14)')
        assert p.evaluate('heard===1 && __game.vents.heat.x>.6 && __game.vents.heat.y<.25')
        p.evaluate('__game.fast(25)')
        assert p.evaluate('heard===1 && __game.vents.heat.y>.6')
        if out:p.screenshot(path=str(out/f'{w}-reply.jpg'),quality=94)
        if touch:
            act('#jump')
            p.evaluate('__game.step(1)')
            assert p.inner_text('#zone')=='月虹の晶洞'
            act('#jump')
            p.evaluate('__game.step(1)')
            assert p.inner_text('#zone')=='沈没船の墓場'
            act('#jump')
            p.evaluate('__game.step(1)')
            assert p.inner_text('#zone')=='星環の淵'
            act('#jump')
            p.evaluate('__game.step(1)')
            assert p.inner_text('#zone')=='有光層'
            act('#fxBtn')
            p.get_by_text("熱水域",exact=True).tap()
            p.evaluate('__game.step(1)')
            assert p.inner_text('#zone')=='黒煙の庭'
        else:
            p.keyboard.press('5')
            p.evaluate('__game.fast(5)')
            assert p.evaluate('!__game.vents.group.visible && __game.S.spurLight.l.color.b>0.9')
            p.evaluate('__game.input({right:true,boost:true});__game.fast(316);__game.input(null)')
            assert p.evaluate('__game.sim.p.x>2200 && !__game.observation.watching')
            assert p.inner_text('#zone')=='黒煙の庭'
            p.evaluate('__game.input({left:true,boost:true});__game.fast(250);__game.input(null)')
            assert p.inner_text('#zone')=='星鯨の大空洞'
        print(w,'OK')
        assert not errors,errors
        p.close()
    b.close()
