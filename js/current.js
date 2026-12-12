// Based on wedgew00d/vector-tide-s04 (240dfab). World-space solid boundaries and drifting tracers.
function spawnCurrent(THREE,renderer,Z,scene,rect,full){
const X=Z.WORLD,Y=-Z.SEABED,w=Z.FLOW_W,h=Z.FLOW_H;
const bits=new Uint8Array(w*h*4);
for(let j=0;j<h;j++)for(let i=0;i<w;i++)bits[4*(i+j*w)]=Z.solid((i+.5)*X/w,(j+.5)*Y/h-Y)?255:0;
const mask=new THREE.DataTexture(bits,w,h);mask.needsUpdate=true;
let region=Z.flowWindow(0,0,full);
const scaleX=region.w/w,scaleY=region.h/h;
const FQ={cam:new THREE.OrthographicCamera(-1,1,1,-1,0,1), sc:new THREE.Scene(), quad:new THREE.Mesh(new THREE.PlaneGeometry(2,2))}; FQ.sc.add(FQ.quad);
function makeFluid(P){ // P: velDiss, dyeDiss, iter, gradK, curl, disp
  const VS="varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }";
  const tx={value:new THREE.Vector2()};
  function mat(fs,un){ return new THREE.ShaderMaterial({vertexShader:VS, fragmentShader:"precision highp float; varying vec2 vUv; uniform vec2 texel; uniform sampler2D walls; uniform vec4 flowRect; float rock(vec2 q){return texture2D(walls,flowRect.xy+q*flowRect.zw).r;}\n"+fs,
    uniforms:Object.assign({flowRect:rect,texel:tx,walls:{value:mask}},un), depthTest:false, depthWrite:false, blending:THREE.NoBlending}); }
  const N4="float L=texture2D(T,vUv-vec2(texel.x,0.)).x, R=texture2D(T,vUv+vec2(texel.x,0.)).x, B=texture2D(T,vUv-vec2(0.,texel.y)).x, U=texture2D(T,vUv+vec2(0.,texel.y)).x; float pc=texture2D(T,vUv).x; if(rock(vUv-vec2(texel.x,0.))>.5)L=pc;if(rock(vUv+vec2(texel.x,0.))>.5)R=pc;if(rock(vUv-vec2(0.,texel.y))>.5)B=pc;if(rock(vUv+vec2(0.,texel.y))>.5)U=pc;";
  const m={
    shift:mat(`uniform sampler2D src;uniform vec2 delta;
      void main(){
        vec2 q=vUv+delta;
        bool inside=all(greaterThanEqual(q,vec2(0.)))&&all(lessThan(q,vec2(1.)));
        gl_FragColor=inside?texture2D(src,q):vec4(0.);
      }`,{src:{value:null},delta:{value:new THREE.Vector2()}}),
    adv:mat("uniform sampler2D uV,uS; uniform float dt,diss; void main(){ vec2 c=vUv-dt*texture2D(uV,vUv).xy*texel; gl_FragColor=(1.-rock(vUv))*(1.-rock(c))*texture2D(uS,c)/(1.+diss*dt); }",{uV:{value:null},uS:{value:null},dt:{value:.016},diss:{value:1}}),
    splat:mat("uniform sampler2D uT; uniform vec2 pt; uniform vec3 col; uniform float rad,asp; void main(){ vec2 p=vUv-pt; p.x*=asp; gl_FragColor=(1.-rock(vUv))*vec4(texture2D(uT,vUv).xyz+col*exp(-dot(p,p)/rad),1.); }",{uT:{value:null},pt:{value:new THREE.Vector2()},col:{value:new THREE.Vector3()},rad:{value:.002},asp:{value:1}}),
    // 中心から外へ押す入力（輪になって広がる）
    radial:mat("uniform sampler2D uT; uniform vec2 pt; uniform float amp,sig; void main(){ vec2 p=(vUv-pt)*vec2("+X*scaleX/(Y*scaleY)+",1.); float r=length(p); vec2 v=p/(r+1e-5)*amp*(r/sig)*exp(-r*r/(sig*sig)); gl_FragColor=(1.-rock(vUv))*vec4(texture2D(uT,vUv).xy+v,0.,1.); }",{uT:{value:null},pt:{value:new THREE.Vector2()},amp:{value:1},sig:{value:.03}}),
    curl:mat("uniform sampler2D uV; void main(){ float L=texture2D(uV,vUv-vec2(texel.x,0.)).y, R=texture2D(uV,vUv+vec2(texel.x,0.)).y, B=texture2D(uV,vUv-vec2(0.,texel.y)).x, U=texture2D(uV,vUv+vec2(0.,texel.y)).x; gl_FragColor=vec4(.5*(R-L-U+B),0.,0.,1.); }",{uV:{value:null}}),
    // Add both strokes before divergence/pressure, in the existing vorticity
    // pass. Each Gaussian has a fast centre and a slower return at its sides.
    vort:mat(`
      uniform sampler2D uV,T;
      uniform float dt,curl;
      uniform bool beating,boiling;
      uniform vec4 upwelling[3];
      uniform vec4 port,starboard;
      vec2 jet(vec2 world,vec4 fin){
        vec2 a=fin.zw/max(length(fin.zw),.0001);
        vec2 b=vec2(-a.y,a.x),p=world-fin.xy;
        float x=(dot(p,a)-6.)/13.,y=dot(p,b)/10.;
        float lobe=exp(-x*x-y*y);
        return lobe*((1.-2.*y*y)*fin.zw+1.54*x*y*b*length(fin.zw));
      }
      void main(){
        ${N4}
        float c=texture2D(T,vUv).x;
        vec2 f=.5*vec2(abs(U)-abs(B),abs(R)-abs(L));
        f/=length(f)+1e-4; f*=curl*c; f.y*=-1.;
        if(beating||boiling){
          vec2 world=(flowRect.xy+vUv*flowRect.zw-vec2(0.,1.))*vec2(${X}.0,${Y}.0);
          vec2 force=beating ? jet(world,port)+jet(world,starboard) : vec2(0.);
          if(boiling){
            for(int i=0;i<3;i++){
              vec4 v=upwelling[i];
              vec2 p=world-v.xy;
              if(abs(p.x)<44. && abs(p.y)<77.) {
                // Narrow updraft, broad return flow. Apply before the pressure solve.
                vec2 q=vec2((p.x-.26*v.z*p.y)/10.,(p.y-18.)/24.);
                force+=vec2(v.z-.14*q.x,1.-.73*q.x*q.x)*v.w*exp(-dot(q,q));
              }
            }
          }
          f+=force*(1.-rock(vUv));
        }
        vec2 v=texture2D(uV,vUv).xy+f*dt;
        gl_FragColor=vec4(clamp(v,-1000.,1000.),0.,1.);
      }`,{uV:{value:null},T:{value:null},dt:{value:.016},curl:{value:P.curl},
        boiling:{value:false},upwelling:{value:Array.from({length:3},()=>new THREE.Vector4())},
        beating:{value:false},port:{value:new THREE.Vector4()},starboard:{value:new THREE.Vector4()}}),
    div:mat("uniform sampler2D uV; void main(){ vec2 c=texture2D(uV,vUv).xy; float L=texture2D(uV,vUv-vec2(texel.x,0.)).x, R=texture2D(uV,vUv+vec2(texel.x,0.)).x, B=texture2D(uV,vUv-vec2(0.,texel.y)).y, U=texture2D(uV,vUv+vec2(0.,texel.y)).y; if(vUv.x-texel.x<0.) L=-c.x; if(vUv.x+texel.x>1.) R=-c.x; if(vUv.y-texel.y<0.) B=-c.y; if(vUv.y+texel.y>1.) U=-c.y; if(rock(vUv-vec2(texel.x,0.))>.5)L=-c.x;if(rock(vUv+vec2(texel.x,0.))>.5)R=-c.x;if(rock(vUv-vec2(0.,texel.y))>.5)B=-c.y;if(rock(vUv+vec2(0.,texel.y))>.5)U=-c.y; gl_FragColor=vec4(.5*(R-L+U-B),0.,0.,1.); }",{uV:{value:null}}),
    clr:mat("uniform sampler2D uT; uniform float val; void main(){ gl_FragColor=val*texture2D(uT,vUv); }",{uT:{value:null},val:{value:.8}}),
    prs:mat("uniform sampler2D T,uD; void main(){ "+N4+" gl_FragColor=vec4((L+R+B+U-texture2D(uD,vUv).x)*.25,0.,0.,1.); }",{T:{value:null},uD:{value:null}}),
    grad:mat("uniform sampler2D T,uV; uniform float k; void main(){ "+N4+" gl_FragColor=(1.-rock(vUv))*vec4(texture2D(uV,vUv).xy-k*vec2(R-L,U-B),0.,1.); }",{T:{value:null},uV:{value:null},k:{value:P.gradK}}),
    disp:mat("uniform sampler2D uD,uV; uniform float dt,decay,gain; void main(){ vec2 v=texture2D(uV,vUv).xy; vec2 d=texture2D(uD,vUv-dt*v*texel).xy+v*texel*dt*gain; gl_FragColor=vec4(d*decay,0.,1.); }",{uD:{value:null},uV:{value:null},dt:{value:.016},decay:{value:.97},gain:{value:.55}})
  };
  function rt(w,h){ return new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false,stencilBuffer:false}); }
  function dbl(w,h){ const o={read:rt(w,h),write:rt(w,h),swap(){ const t=o.read; o.read=o.write; o.write=t; },dispose(){ o.read.dispose(); o.write.dispose(); }}; return o; }
  let w=0,h=0,vel,dye,dsp,prs,dvT,clT;
  function run(mt,target){ FQ.quad.material=mt; renderer.setRenderTarget(target); renderer.render(FQ.sc,FQ.cam); }
  const F={
    get vel(){return vel.read.texture},get h(){ return h; }, get dye(){ return dye.read.texture; }, get disp(){ return dsp.read.texture; },
    size(W,H){
      const a=W*scaleX/(H*scaleY), nh=region.h, nw=region.w;
      if(nw===w&&nh===h) return;
      [vel,dye,dsp,prs].forEach(o=>o&&o.dispose()); [dvT,clT].forEach(o=>o&&o.dispose());
      w=nw; h=nh; vel=dbl(w,h); dye=dbl(w*2,h*2); prs=dbl(w,h); dvT=rt(w,h); clT=rt(w,h); if(P.disp) dsp=dbl(w,h);
      tx.value.set(1/w,1/h); m.splat.uniforms.asp.value=a;
    },
    // Shift the persistent textures together. Cell centers map to cell centers,
    // including on the 2x dye lattice. Scratch targets are overwritten each step.
    follow(x,y){
      const next=Z.flowWindow(x,y,full);
      const dx=next.x-region.x,dy=next.y-region.y;
      if(dx||dy){
        const u=m.shift.uniforms;
        u.delta.value.set(dx/w,dy/h);
        for(const pair of [vel,dye,prs]){
          u.src.value=pair.read.texture;
          run(m.shift,pair.write);pair.swap();
        }
        renderer.setRenderTarget(null);
        region=next;
      }
      rect.value.set(region.x/Z.FLOW_W,region.y/Z.FLOW_H,scaleX,scaleY);
    },
    get region(){return {...region};},
    splat(x,y,vx,vy,d,rad){
      const u=m.splat.uniforms; u.pt.value.set(x,y);
      if(vx||vy){ u.uT.value=vel.read.texture; u.col.value.set(vx,vy,0); u.rad.value=rad||.0022; run(m.splat,vel.write); vel.swap(); }
      if(d){ u.uT.value=dye.read.texture; u.col.value.set(d,0,0); u.rad.value=(rad||.0022)*.5; run(m.splat,dye.write); dye.swap(); }
    },
    radial(x,y,amp,sig){ const u=m.radial.uniforms; u.pt.value.set(x,y); u.amp.value=amp; u.sig.value=sig; u.uT.value=vel.read.texture; run(m.radial,vel.write); vel.swap(); },
    step(dt,jets,vents){
      if(P.curl>0){
        const u=m.vort.uniforms;
        u.beating.value=!!jets;
        u.boiling.value=!!vents;
        if(vents)u.upwelling.value=vents;
        if(jets){u.port.value.copy(jets.a);u.starboard.value.copy(jets.b);}
        m.curl.uniforms.uV.value=vel.read.texture; run(m.curl,clT);
        m.vort.uniforms.uV.value=vel.read.texture; m.vort.uniforms.T.value=clT.texture; m.vort.uniforms.dt.value=dt; run(m.vort,vel.write); vel.swap();
      }
      if(P.iter>0){
        m.div.uniforms.uV.value=vel.read.texture; run(m.div,dvT);
        m.clr.uniforms.uT.value=prs.read.texture; run(m.clr,prs.write); prs.swap();
        m.prs.uniforms.uD.value=dvT.texture;
        for(let i=0;i<P.iter;i++){ m.prs.uniforms.T.value=prs.read.texture; run(m.prs,prs.write); prs.swap(); }
        m.grad.uniforms.T.value=prs.read.texture; m.grad.uniforms.uV.value=vel.read.texture; run(m.grad,vel.write); vel.swap();
      }
      const a=m.adv.uniforms; a.dt.value=dt;
      a.uV.value=vel.read.texture; a.uS.value=vel.read.texture; a.diss.value=P.velDiss; run(m.adv,vel.write); vel.swap();
      a.uV.value=vel.read.texture; a.uS.value=dye.read.texture; a.diss.value=P.dyeDiss; run(m.adv,dye.write); dye.swap();
      if(P.disp){ const d=m.disp.uniforms; d.uD.value=dsp.read.texture; d.uV.value=vel.read.texture; d.dt.value=dt; d.decay.value=Math.exp(-dt*2.4); run(m.disp,dsp.write); dsp.swap(); }
      renderer.setRenderTarget(null);
    }
  };
  return F;
}
const flow=makeFluid({velDiss:.62,dyeDiss:.77,iter:10,gradK:.82,curl:17,disp:false}); flow.size(X,Y);
const n=144, make=()=>new THREE.WebGLRenderTarget(n,n,{type:THREE.FloatType,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,depthBuffer:false});
let a=make(),b=make(),last=-1,ink=null,plume=null;
const U={flowRect:rect,pos:{value:null},vel:{value:null},dye:{value:null},walls:{value:mask},dt:{value:0},time:{value:0},source:{value:new THREE.Vector2()},origin:{value:new THREE.Vector2()}};
const step=new THREE.ShaderMaterial({uniforms:U,depthTest:false,depthWrite:false,vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`
varying vec2 q;uniform vec4 flowRect;uniform sampler2D pos,vel,walls;uniform float dt,time;uniform vec2 source,origin;
float hash(vec2 p){vec3 r=fract(p.xyx*.1031);r+=dot(r,r.yzx+33.33);return fract((r.x+r.y)*r.z);}
void main(){
 vec4 s=texture2D(pos,q);float k=hash(q*9.53), l=hash(q.yx*17.19+2.);s.z-=dt*(.18+.25*l);
 if(s.z<=0.){
 vec2 seed=vec2(hash(q*vec2(7.1,3.7)+mod(floor(time*6.),17.)),hash(q.yx*vec2(12.9,5.1)+mod(floor(time*7.),19.)+3.));
 s.xy=k<.033?mix(origin,source,step(.016,k))+(seed-.5)*vec2(${61/X},${65/Y}):seed;
 s.z=.1+.9*hash(q+time);s.w=l;
 }
 vec2 uv=(s.xy-flowRect.xy)/flowRect.zw;
 vec2 V=texture2D(vel,uv).xy*step(max(abs(uv.x-.5),abs(uv.y-.5)),.5);
 vec2 dest=s.xy+dt*(V+vec2(1.8*sin(s.y*35.+time*.9+k),1.8+cos(s.x*24.+time)))/vec2(${w}.0,${h}.0);
 if(texture2D(walls,dest).r>.5||dest.y>1.)s.z=0.;else s.xy=dest;
 gl_FragColor=s;}`});
const g=new THREE.BufferGeometry(),ids=new Float32Array(n*n*3);
for(let i=0;i<n*n;i++){ids[3*i]=(i%n+.5)/n;ids[3*i+1]=(Math.floor(i/n)+.5)/n}
g.setAttribute('position',new THREE.BufferAttribute(ids,3));
const pts=new THREE.Points(g,new THREE.ShaderMaterial({uniforms:U,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,vertexShader:`
uniform vec4 flowRect;uniform sampler2D pos,dye,vel;uniform float time;varying vec3 col;
void main(){vec4 s=texture2D(pos,position.xy);vec2 uv=(s.xy-flowRect.xy)/flowRect.zw;float d=texture2D(dye,uv).r;
float e=min(1.6,d*1.5+length(texture2D(vel,uv).xy)*.013);
col=mix(vec3(.05,.92,1.),vec3(1.,.44,.12),step(.83,s.w))*(.058+e*.27)*smoothstep(0.,.18,s.z)*(.67+.33*sin(time*3.+s.w*43.));
gl_Position=projectionMatrix*modelViewMatrix*vec4(s.x*${X}.0,(s.y-1.)*${Y}.0,-1.-s.w*3.,1.); gl_PointSize=1.+step(.95,s.w)*step(.45,e);}`,fragmentShader:'varying vec3 col;void main(){gl_FragColor=vec4(col,1.);}' }));
pts.frustumCulled=false;pts.renderOrder=8;scene.add(pts);
const localX=x=>(x/X-rect.value.x)/scaleX, localY=y=>(1+y/Y-rect.value.y)/scaleY;
function inject(x,y,vx,vy,d,r){
 const u=localX(x),v=localY(y);
 if(u<-.06||v<-.08||u>1.06||v>1.08)return;
 flow.splat(u,v,vx,vy,d,r/(scaleY*scaleY));
}
return {flow,mask,stir(...args){ink=args},pulse(x,y){plume=[x,y]},tick(t,p,j,enabled,jets,vents){
 pts.visible=enabled;
 let dt=last<0?.03:Math.min(.05,t-last);last=t;if(!enabled||dt<=0)return;
 const k=dt*60,ang=t*3,fx=p.x-12*p.face,fy=p.y-5;
 if(plume){const [x,y]=plume;flow.radial(localX(x),localY(y),168,.041/scaleY);for(let a=0;a<6.28;a+=Math.PI/4)inject(x+21*Math.cos(a),y+21*Math.sin(a),-27*Math.sin(a),27*Math.cos(a),1.6,.00013);plume=null}
 if(ink){inject(...ink);ink=null}
 if(p.spd>.08)inject(fx,fy,(-6*p.vx+5*Math.sin(ang*4))*k,(-6*p.vy+5*Math.cos(ang*4))*k,.32*k,.000115);
 if(!Z.inCave(p)&&!Z.inBasin(p)&&!Z.inVents(p)&&!Z.inGeode(p)&&!Z.inWreck(p)&&!Z.inAbyss(p))inject(j.x+15*Math.cos(ang),j.y-11,6*k*Math.sin(ang),-k*(6+4*Math.cos(ang)),.095*k,.00022);
 // Two low-dye jets below the lip drive the trailing wake on contraction.
 if(j.giant && j.giant.jet>.05){
   const g=j.giant;
   for(const side of [-1,1]){
     inject(g.x+side*19,g.y-20,side*6*k*g.jet,-13*k*g.jet,.018*k*g.jet,.00022);
   }
 }
 flow.step(dt,jets,vents);
 U.origin.value.set(j.x/X,1+j.y/Y);U.source.value.set(fx/X,1+fy/Y);U.pos.value=a.texture;U.vel.value=flow.vel;U.dye.value=flow.dye;U.time.value=t;U.dt.value=dt;
 FQ.quad.material=step;renderer.setRenderTarget(b);renderer.render(FQ.sc,FQ.cam);[a,b]=[b,a];U.pos.value=a.texture;renderer.setRenderTarget(null)
}};
}
