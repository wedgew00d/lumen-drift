"""Sample the response at each height, verify settling and the observation lens."""
from pathlib import Path
import os,sys
from playwright.sync_api import sync_playwright

url=(Path(__file__).resolve().parents[1]/'index.html').as_uri()+'?manual'
out=Path(sys.argv[1]) if len(sys.argv)>1 else None
if out: out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--enable-unsafe-swiftshader'])
    errors=[]
    def start(w,h,touch=False,fragment='#whale'):
        p=b.new_page(viewport=dict(width=w,height=h),is_mobile=touch,has_touch=touch)
        p.on('pageerror',lambda e: errors.append(str(e)))
        p.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
        p.goto(url+fragment)
        p.wait_for_function('window.__ready')
        return p
    p=start(864,486)
    sample="""hz=>{
      const T=THREE,Z=DiveSim,r=new T.WebGLRenderer(),game=__game;
      r.autoClear=false;
      const plane=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1);
      const quad=new T.Mesh(new T.PlaneGeometry(2,2));plane.add(quad);
      const rect={value:new T.Vector4()},stage={scene:new T.Scene(),SU:game.S.SU};
      const pmat=(fs,u)=>new T.ShaderMaterial({fragmentShader:fs,depthTest:false,
        vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
        uniforms:Object.assign(u,{flowRect:rect})});
      let target;
      function pass(mat,rt){
        quad.material=mat;r.setRenderTarget(rt);r.render(plane,cam);target=rt;
      }
      const current=spawnCurrent(T,r,Z,stage.scene,rect,false);
      const floor=createGarden(T,stage,Z,rect,pmat,pass,true);
      const data=new Float32Array(128*26*4);
      function read(){
        r.readRenderTargetPixels(target,0,0,128,26,data);
        if(!data.every(Number.isFinite))throw Error('non-finite state');
        const values=(row,c)=>Array.from({length:128},(_,i)=>Math.abs(data[(row*128+i)*4+c]));
        let count=0,high=0;
        for(let i=128*10*4;i<data.length;i+=4){
          if(data[i+1]>0)count++;
          high=Math.max(data[i+1],high);
        }
        return {above:Math.max(...values(3,2)),drive:Math.max(...values(9,2)),
          bend:Math.max(...values(9,0)),lit:Math.max(...values(9,3)),high,count};
      }
      const diver={x:1450,y:-854,face:1,spd:0},j={x:400,y:-832};
      const tick=(t,source)=>{
        current.tick(t,diver,j,true,source);
        floor.update(t,t,216,384,current,true);
      };
      stage.SU.uCam.value.set(1550,-812,250);
      current.flow.follow(1550,-812);
      tick(0,null);const still=read();
      const peaks={};const first={};
      for(let i=1;i<=2.5*hz;i++){
        const t=i/hz;
        tick(t,game.whale.update(t,null,216,384,true,true));
        if(i%Math.max(1,hz/20))continue;
        for(const [k,v] of Object.entries(read())){
          peaks[k]=Math.max(peaks[k]||0,v);
          if(v>.05&&!first[k])first[k]=t;
        }
      }
      // Clear the external velocity field, leave the seabed untouched.
      current.flow.follow(200,-50);current.flow.follow(1550,-812);
      for(let i=1;i<=6*hz;i++)floor.update(2.5+i/hz,2.5+i/hz,216,384,current,true);
      const settled=read();
      // Without a whale, stirs near the rock can still lift sediment.
      for(let i=1;i<=hz;i++){
        current.stir(1618,-896,9,-4,0,.00041);
        tick(8.5+i/hz,null);
      }
      const stirred=read();
      r.dispose();
      return {still,first,peaks,settled,stirred};
    }"""
    for hz in (20,60):
        d=p.evaluate(sample,hz)
        print(hz,d)
        assert not errors,errors
        assert max(d['still'].values())==0
        assert d['first']['above']<d['first']['drive']<d['first']['lit']
        assert d['peaks']['count']>=15 and d['peaks']['bend']>.08 and d['peaks']['high']>8
        assert d['settled']['count']==0 and d['settled']['lit']<.005 and d['settled']['bend']<.005
        assert d['stirred']['count']>0
    p.reload()
    p.keyboard.press('h')
    p.evaluate("document.querySelector('#clean').style.opacity=0")
    p.keyboard.press('o')
    for i in range(54):p.evaluate('__game.step(3)')
    assert p.evaluate('__game.observation.bottomFocus===1')
    p.keyboard.press('r')
    def shot():
        p.evaluate('__game.draw()')
        return p.screenshot(type='jpeg',quality=96)
    frame=p.evaluate('__game.sim.frame')
    on=shot()
    p.keyboard.press('u')
    off=shot()
    assert on!=off and not p.evaluate('__game.garden.shared.respond.value')
    p.keyboard.press('u')
    assert on==shot() and p.evaluate('__game.sim.frame')==frame
    if out:
        (out/'garden-on.jpg').write_bytes(on)
        (out/'garden-off.jpg').write_bytes(off)
    p.keyboard.press('c')
    p.evaluate('__game.fast(60)')
    assert p.evaluate('!__game.observation.bottomView && __game.observation.watching')
    p.keyboard.press('o')
    p.evaluate('__game.fast(60);__game.input({left:true});__game.fast(60)')
    assert p.evaluate('__game.observation.bottomFocus===0 && !__game.observation.watching')
    p.close()
    print('Frozen comparison and camera OK')
    for w,h in [(844,390),(390,844),(320,568)]:
        p=start(w,h,True,'#garden')
        p.evaluate('__game.step(2)')
        assert p.evaluate('__game.observation.bottomFocus===1')
        assert p.evaluate("""()=>Array.from(document.querySelectorAll('nav button')).every(el=>{
          const r=el.getBoundingClientRect();
          return r.left>=0 && r.right<=innerWidth && r.bottom<=innerHeight &&
            el===document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
        })"""),w
        if out:p.screenshot(path=str(out/f'{w}-seabed.jpg'),quality=92)
        p.tap('#ping')
        p.evaluate('__game.fast(45)')
        p.tap('#seabed')
        p.evaluate('__game.fast(60)')
        assert p.evaluate('__game.observation.bottomFocus===0')
        p.tap('#jump')
        p.evaluate('__game.step(1)')
        assert not p.is_visible('#seabed')
        assert not errors,errors
        print(w,'OK')
        p.close()
    b.close()
