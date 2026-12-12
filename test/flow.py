"""Read back the same patch of flowing water in world space on two GPU grids."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--enable-unsafe-swiftshader'])
    p=browser.new_page(viewport=dict(width=480,height=270))
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
    p.goto((Path(__file__).resolve().parents[1]/'index.html').as_uri()+'?manual')
    result=p.evaluate('''()=>{
      const T=THREE,Z=DiveSim,r=new T.WebGLRenderer();
      r.autoClear=false;
      const rt=new T.WebGLRenderTarget(12,12), scene=new T.Scene();
      const cam=new T.OrthographicCamera(-1,1,1,-1,0,1);
      const u={velocity:{value:null},dye:{value:null},flowRect:{value:null}};
      const mat=new T.ShaderMaterial({
        uniforms:u,depthWrite:false,depthTest:false,
        vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader:Z.fieldUV+`
          uniform sampler2D velocity,dye;
          void main(){
            vec2 uv=swimUV(vec2(1380.,-815.)+(gl_FragCoord.xy-6.)*2.5);
            gl_FragColor=vec4(.5+texture2D(velocity,uv).xy*.01,texture2D(dye,uv).r,1.);
          }`
      });
      scene.add(new T.Mesh(new T.PlaneGeometry(2,2),mat));
      function solver(full){
        const rect={value:new T.Vector4()},s=spawnCurrent(T,r,Z,new T.Scene(),rect,full);
        const p={x:1450,y:-854,face:1,spd:0},j={x:400,y:-832};
        function read(){
          u.velocity.value=s.flow.vel;u.dye.value=s.flow.dye;u.flowRect.value=rect.value;
          const raw=new Uint8Array(12*12*4);
          r.setRenderTarget(rt);r.render(scene,cam);r.readRenderTargetPixels(rt,0,0,12,12,raw);
          return Array.from(raw);
        }
        s.flow.follow(1300,-815);
        const empty=read();
        s.stir(1380,-815,35,-23,.8,.00025);
        s.tick(1,p,j,true);
        const before=read(),origin=s.flow.region;
        s.flow.follow(1450,-600);
        const after=read(),shift=s.flow.region;
        s.flow.follow(1300,-815);
        const back=read();
        s.tick(1+1/60,p,j,true);
        const next=read();
        s.flow.follow(200,-45);s.flow.follow(1300,-815);
        return {before,after,back,empty,next,reset:read(),origin,shift};
      }
      return [solver(false),solver(true)];
    }''')
    crop,full=result
    def diff(a,b):
        return max(abs(x-y) for x,y in zip(a,b))
    assert not errors,errors
    print(crop['origin'],crop['shift'],full['origin'])
    assert all(crop['origin'][k]!=crop['shift'][k] for k in ('x','y'))
    assert full['origin']==full['shift']
    for channel in range(3):
        assert diff(crop['before'][channel::4],crop['empty'][channel::4])>10
    for key in ('after','back'):
        assert diff(crop['before'],crop[key])<=1
    assert diff(crop['reset'],crop['empty'])<=1
    for key in ('before','next'):
        d=diff(crop[key],full[key])
        print(key,'max difference / 255',d)
        assert d<=3
    browser.close()
