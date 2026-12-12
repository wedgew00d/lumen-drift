"""Exercise the GPU with the actual animated flukes, then remove the forcing."""
from pathlib import Path
import os,sys
from playwright.sync_api import sync_playwright

url=(Path(__file__).resolve().parents[1]/'index.html').as_uri()+'?manual#whale'
out=Path(sys.argv[1]) if len(sys.argv)>1 else None
if out: out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--enable-unsafe-swiftshader'])
    p=b.new_page(viewport=dict(width=768,height=432))
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
    p.goto(url)
    check='''hz=>{
      const T=THREE,Z=DiveSim,g=__game,r=new T.WebGLRenderer();
      r.autoClear=false;
      const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1);
      const rect={value:new T.Vector4()},quad=new T.Mesh(new T.PlaneGeometry(2,2));
      scene.add(quad);
      const S={scene:new T.Scene(),SU:{uCam:g.S.SU.uCam}};
      const eye=S.SU.uCam.value.set(1550,-812,250);
      const p={x:1450,y:-854,face:1,spd:0},j={x:400,y:-832};
      const water=spawnCurrent(T,r,Z,S.scene,rect,false);
      const pmat=(fs,u)=>new T.ShaderMaterial({fragmentShader:fs,depthTest:false,
        vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
        uniforms:Object.assign(u,{flowRect:rect})});
      let target;
      function pass(material,rt){
        quad.material=material;r.setRenderTarget(rt);r.render(scene,cam);
        target=rt;
      }
      const wake=createWake(T,S,Z,rect,pmat,pass);
      const state=new Float32Array(48*72*4);
      function read(){
        r.readRenderTargetPixels(target,0,0,48,72,state);
        if(!state.every(Number.isFinite))throw Error('Non-finite state');
        const fish=state.slice(4*(68*48+172));
        return Math.max(...fish.map(Math.abs).filter((v,i)=>i%4<2));
      }
      const vel=pmat(Z.fieldUV+`
        uniform sampler2D speed;
        void main(){
          vec2 p=vec2(1590.,-861.)+gl_FragCoord.xy*2.;
          vec2 v=texture2D(speed,swimUV(p)).xy;
          gl_FragColor=vec4(.5+.01*v,.02*length(v),1.);
        }`,{speed:{value:null}});
      const rt=new T.WebGLRenderTarget(96,80);
      function peak(){
        const px=new Uint8Array(96*80*4);
        vel.uniforms.speed.value=water.flow.vel;pass(vel,rt);
        r.readRenderTargetPixels(rt,0,0,96,80,px);
        let pos=0,neg=0,mag=0;
        for(let i=0;i<px.length;i+=4){
          mag=Math.max(mag,px[i+2]);
          pos=Math.max(pos,px[i+1]-128);
          neg=Math.max(neg,128-px[i+1]);
        }
        return {mag,pos,neg};
      }
      water.flow.follow(1550,-812);
      const fin=t=>g.whale.update(t,null,216,384,true,true);
      const a=fin(.7).a.clone();
      eye.x+=59;
      const b=fin(.7).a.clone();
      eye.x-=59;
      if(a.x===b.x||a.z!==b.z||a.w!==b.w)throw Error('Camera induced force');
      if(a.w*fin(3.1).a.w>=0)throw Error('Stroke did not reverse');
      water.tick(0,p,j,true);
      const empty=peak();
      let fish=0;
      for(let i=1;i<=1.8*hz;i++){
        const t=i/hz,jets=fin(t);
        water.tick(t,p,j,true,jets);
        wake.update(t,t,216,water,jets,0);
        if(i%(.3*hz)===0)fish=Math.max(fish,read());
      }
      const strip=state.slice(0,48*32*4),spark=state.slice(48*32*4,48*68*4);
      const live=a=>a.filter((v,i)=>i%4===2&&v>0).length;
      const on=peak();
      water.tick(1.85,p,j,true);
      const residual=peak();
      // Drop the old patch and let the swimmers return in still water.
      water.flow.follow(210,-40);water.flow.follow(1550,-812);
      const reset=peak();
      for(let i=1;i<=2.5*hz;i++){
        const t=1.85+i/hz;wake.update(t,t,216,water,fin(t),0);
      }
      const returned=read();
      const result={empty,on,residual,reset,fish,returned,strip:live(strip),spark:live(spark)};
      r.dispose();
      return result;
    }'''
    for hz in (20,60):
        result=p.evaluate(check,hz)
        print(hz,result)
        assert not errors,errors
        assert result['empty']['mag']==result['reset']['mag']==0
        assert min(result['on']['pos'],result['on']['neg'])>3
        assert result['residual']['mag']>5
        assert result['fish']>1 and result['returned']<.25
        assert result['strip']>400 and result['spark']>1200
    p.reload()
    p.keyboard.press('h')
    p.evaluate("document.querySelector('#clean').style.opacity=0")
    p.keyboard.press('q')
    # Advance the fluid at 20 Hz, including the whale's response.
    for i in range(47): p.evaluate('__game.step(3)')
    p.keyboard.press('r')
    def shot():
        p.evaluate('__game.draw()')
        return p.screenshot(type='jpeg',quality=96)
    frame=p.evaluate('__game.sim.frame')
    on=shot()
    p.keyboard.press('y')
    off=shot()
    assert off!=on and not p.evaluate('__game.wake.uniforms.live.value')
    p.keyboard.press('y')
    assert shot()==on and p.evaluate('__game.sim.frame')==frame
    if out:
        (out/'wake-on.jpg').write_bytes(on)
        (out/'wake-off.jpg').write_bytes(off)
    assert not errors,errors
    print('Frozen wake comparison OK')
    p.close()
    # Smoke-test the fallback when float render targets are unavailable.
    p=b.new_page(viewport=dict(width=640,height=360))
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
    p.add_init_script("""const original=WebGL2RenderingContext.prototype.getExtension;
        WebGL2RenderingContext.prototype.getExtension=function(name){
          return name==='EXT_color_buffer_float'?null:original.call(this,name);
        }""")
    p.goto(url)
    p.evaluate('__game.fast(48)')
    p.keyboard.press('c')
    p.evaluate('__game.fast(57)')
    p.keyboard.press('q')
    p.evaluate('__game.fast(86)')
    assert p.inner_text('#flow')=='流体 非対応'
    assert p.evaluate('__game.wake===null && __game.song.sounded')
    p.keyboard.press('6')
    p.keyboard.press('c')
    p.evaluate('__game.fast(57)')
    p.keyboard.press('q')
    p.evaluate('__game.fast(74)')
    assert p.inner_text('#zone')=='黒煙の庭'
    assert p.evaluate('__game.vents.clouds.visible && __game.vents.heat.y>.6')
    assert not errors,errors
    print('No-float fallback OK')
    b.close()
