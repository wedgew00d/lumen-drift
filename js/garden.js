// 目覚める海底. 128 columns run from x=1280 to 1820. The rock gardens
// are set behind the swimming plane. They never change its collision mask.
const gardenMotion=`
  uniform bool respond;
  uniform sampler2D bed;
  vec4 bedState(float x){
    if(!respond||x<1280.||x>1820.)return vec4(0.);
    float u=(x-1280.)*(128./540.)-.5;
    vec2 a=vec2((floor(u)+.5)/128.,9.5/26.);
    return mix(texture2D(bed,a),texture2D(bed,a+vec2(1./128.,0.)),fract(u));
  }
`;
function createGarden(T,S,Z,flowRect,pmat,pass,supported){
  const root=new T.Group(),rand=Z.mulberry(90517),tau=Math.PI*2;
  S.scene.add(root);
  const slot=value=>({value});
  const shared={respond:slot(false),bed:slot(null)};
  const u={...shared,clock:slot(0),height:slot(216),noise:S.SU.tNoise};
  // A shared ridge for roots, sand grains and the visible edge of the ledge.
  const knots=[[1280,-920],[1330,-910],[1382,-890],[1412,-903],[1452,-948],
    [1508,-969],[1556,-949],[1588,-931],[1620,-925],[1644,-902],
    [1666,-908],[1694,-888],[1728,-900],[1762,-918],[1820,-878]];
  function ridge(x){
    let i=1;
    while(i<knots.length-1&&knots[i][0]<x)i++;
    const [a,b]=knots[i-1],[c,d]=knots[i];
    return b+(d-b)*(x-a)/(c-a)+2*Math.sin(.145*x)+1.1*Math.sin(.358*x);
  }
  const profile=new Float32Array(128*4);
  for(let i=0;i<128;i++){
    const x=1280+(i+.5)*540/128;
    profile.set([x,ridge(x),rand(),rand()],i*4);
  }
  const map=new T.DataTexture(profile,128,1,T.RGBAFormat,T.FloatType);
  map.needsUpdate=true;
  const make=()=>new T.WebGLRenderTarget(128,26,{type:T.FloatType,
    minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:false,stencilBuffer:false});
  let read=supported?make():null,write=supported?make():null,last=null,fresh=true;
  const sim=supported?pmat(Z.fieldUV+`
    uniform sampler2D bed,profile,field;
    uniform bool fresh;
    uniform float dt,clock;
    float rand(vec2 x){return fract(52.982*fract(dot(x,vec2(.06711,.005837))));}
    vec4 sampleAt(vec2 id){
      if(fresh)return vec4(0.);
      return texture2D(bed,(id+.5)/vec2(128.,26.));
    }
    vec2 speed(vec2 p){
      vec2 uv=swimUV(p);
      if(max(abs(uv.x-.5),abs(uv.y-.5))>.5)return vec2(0.);
      return texture2D(field,uv).xy;
    }
    void main(){
      vec2 id=floor(gl_FragCoord.xy);
      vec4 home=texture2D(profile,vec2((id.x+.5)/128.,.5));
      vec4 s=sampleAt(id);
      if(id.y<9.){
        // Sample different heights of the same solver. Carry the signed
        // displacement and its energy downward with delay and lateral spread.
        vec2 p=home.xy+vec2(0.,13.+(8.-id.y)*18.);
        vec2 v=speed(p);
        float force=smoothstep(.28,7.5,length(v));
        vec2 dir=v/max(.8,length(v));
        vec3 local=vec3(dir*force,force);
        vec3 incoming=vec3(0.);
        if(id.y>0.){
          vec2 q=id-vec2(0.,1.);
          incoming=sampleAt(q).xyz*.66+.17*(sampleAt(q-vec2(2.,0.)).xyz+sampleAt(q+vec2(2.,0.)).xyz);
          incoming*=.938;
        }
        vec3 target=local.z>incoming.z?local:incoming;
        s.xyz=mix(s.xyz,target,1.-exp(-dt*10.5));
      }else if(id.y==9.){
        vec3 wash=sampleAt(id-vec2(0.,1.)).xyz;
        float drive=clamp(2.2*wash.z,0.,1.);
        float bend=clamp(1.7*wash.x-.48*wash.y,-1.,1.);
        float stiffness=28.+13.*home.z;
        s.y+=dt*(stiffness*(bend-s.x)-6.6*s.y);
        s.x=clamp(s.x+s.y*dt,-1.2,1.2);
        s.z=mix(s.z,drive,1.-exp(-dt*(drive>s.z?7.:1.8)));
        s.w=mix(s.w,smoothstep(.05,.8,s.z),1.-exp(-dt*(2.1+home.w*2.6)));
      }else{
        // Sixteen grains per patch. Resting grains are dormant until the
        // local shear lifts them. The last two rows draw soft fine sediment.
        vec4 root=sampleAt(vec2(id.x,9.));
        float a=rand(id*13.7),b=rand(id.yx*17.21);
        if(s.y<=0.){
          float spawn=rand(id+vec2(floor(clock*13.),floor(clock*7.)));
          float power=smoothstep(.055,.68,root.z);
          s=vec4(0.);
          if(spawn<power*dt*6.9){
            s=vec4(0.,.4,root.x*24.+(a-.5)*13.,(20.+b*30.)*(.75+power*.62));
          }
        }else{
          vec2 v=clamp(speed(home.xy+s.xy),-18.,18.);
          float roll=id.x*.81+s.y*.059+clock*1.53;
          s.z+=dt*(v.x*1.75+root.x*27.+12.*sin(roll)-s.z*1.45);
          s.w+=dt*(v.y*.64-17.-9.*a-s.w*.72);
          s.xy+=s.zw*dt;
          if(s.y<0.)s=vec4(0.);
        }
      }
      gl_FragColor=s;
    }`,{...shared,clock:u.clock,profile:slot(map),field:slot(null),dt:slot(0),fresh:slot(true)}):null;

  const base=`
    ${gardenMotion}
    uniform float clock;
    uniform sampler2D noise;
  `;
  function surface(positions,tags,indices,vs,fs,anchors=null){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('tag',new T.Float32BufferAttribute(tags,4));
    if(anchors)g.setAttribute('anchor',new T.Float32BufferAttribute(anchors,2));
    g.setIndex(indices);
    const m=new T.Mesh(g,new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,
      vertexShader:base+'attribute vec4 tag;'+vs,fragmentShader:fs}));
    m.frustumCulled=false;root.add(m);return m;
  }
  const strip=(a,k,n=2)=>a.push(k-n,k-n+1,k,k,k-n+1,k+1);
  // A dim shelf, with a thin layer of warm sediment along the top.
  {
    const verts=[],tags=[],tri=[];
    for(let x=1280;x<=1820;x+=1.5){
      const y=ridge(x),k=verts.length/3;
      for(const [d,z] of [[0,-12],[2,-7],[7,-5],[22,-5],[100,-5]]){
        verts.push(x,y-d,z);tags.push(d,x,y,rand());
      }
      if(k)for(let j=0;j<4;j++)strip(tri,k+j,5);
    }
    surface(verts,tags,tri,`
      varying vec4 v;
      void main(){
        v=vec4(position.xy,tag.x,bedState(position.x).w);
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,`
      uniform sampler2D noise;
      varying vec4 v;
      void main(){
        float n=texture2D(noise,v.xy*.017).r;
        float m=texture2D(noise,vec2(v.x*.072,v.y*.12)).b;
        float dust=exp(-v.z*(.22+.27*n));
        float bands=.5+.5*sin(v.x*.17+v.y*.87+n*9.+m*1.7);
        float veins=pow(bands,5.);
        float grains=step(.68,m)*step(.48,n);
        vec3 color=vec3(.007,.017,.052)+vec3(.016,.087,.143)*m*n;
        color+=vec3(.038,.12,.17)*(veins*.58+grains)*exp(-v.z*.084);
        color+=vec3(.04,.18,.26)*exp(-v.z*.082)*n;
        color+=mix(vec3(.18,.42,.49),vec3(.50,.29,.18),n)*dust*(.28+m*.89);
        color+=vec3(.11,.34,.43)*v.w*exp(-v.z*.082)*(.42+m);
        gl_FragColor=vec4(color,1.);
      }`);
  }
  // Rooted ribbon kelp. Bend in the vertex shader so the veins, pinnae,
  // and tips ride the same travelling wave without updating CPU geometry.
  const plants=[],marks=[],links=[],lights=[],buds=[];
  const roots=[],cores=[];
  let foot;
  function ribbon(steps,kind,h,phase,fn){
    for(let i=0;i<=steps;i++){
      const v=i/steps,[x,y,z,dx,dy,w]=fn(v);
      const k=plants.length/3,inv=w/Math.max(.001,Math.hypot(dx,dy));
      for(const side of [-1,1]){
        plants.push(x-side*dy*inv,y+side*dx*inv,z);
        marks.push(kind,h,phase,side);roots.push(...foot);
      }
      if(i)strip(links,k);
    }
  }
  function blade(x,h,a,phase,lacy){
    const y=ridge(x)-2,z=-8.3+rand()*2;
    foot=[x,y];
    const path=t=>{
      const th=a+.44*Math.sin(t*4.4+phase);
      const dx=h*(Math.sin(a)*(.44+t*.72)+.18*Math.cos(t*6.+phase));
      const dy=h*(1.-t*.36)*Math.cos(a*.62);
      return [x+h*(Math.sin(a)*(.44*t+.36*t*t)+.03*(Math.sin(t*6.+phase)-Math.sin(phase))),
        y+h*(t-.18*t*t)*Math.cos(a*.62),z-1.4*t,dx,dy,
        lacy?.49*(1.-.64*t):h*(.008+.043*Math.sin(Math.pow(t,.9)*Math.PI))*(.76+.24*Math.cos(th*4.+t*17.))];
    };
    const kind=rand()<.24?1:0;
    ribbon(14,kind,h,phase,path);
    if(!lacy)return;
    for(let i=0;i<11;i++)for(const s of [-1,1]){
      const t=.16+i*.074+(s+1)*.013;
      const [px,py,pz,dx,dy]=path(t);
      const len=h*(.13+.09*rand())*(1.-t*.65)*Math.sin(Math.PI*t)**.52;
      const rad=Math.atan2(dx,dy)+s*(.82+rand()*.38);
      const sx=len*Math.sin(rad),sy=len*Math.cos(rad);
      ribbon(4,kind,h,phase,b=>[px+sx*b,py+sy*b+1.5*b*b,pz,sx,sy+3*b,.10+len*.14*Math.sin(Math.PI*b)]);
    }
  }
  function bloom(x,h,a,phase){
    const y=ridge(x)-2,z=-6.6+rand();
    foot=[x,y];
    const dx=h*a,tipX=x+dx,tipY=y+h;
    ribbon(9,2,h,phase,t=>[x+dx*t*t,y+h*t,z,dx*2*t,h,.54-.24*t]);
    const r=(.21+.11*rand())*h;
    const petals=7;
    for(let i=0;i<petals;i++){
      const angle=tau*i/petals+phase;
      const w=r*Math.cos(angle),rise=r*(.25+.9*rand()),d=r*.42*Math.sin(angle);
      ribbon(5,3,h,phase,t=>[tipX+w*(.4*t+.6*t*t),tipY+rise*(t*1.86-t*t*.86)+d*t,z+d*t*.25,w,
        rise*(1.52-1.04*t)+d,.11+.34*Math.sin(t*Math.PI)]);
      if(i%2===0){
        cores.push(...foot);lights.push(tipX+w,tipY+rise+d,z+d*.25);buds.push(4,h,phase,.44);
      }
    }
    cores.push(...foot);lights.push(tipX,tipY+.5,z+.2);buds.push(5,h,phase,1.);
  }
  for(const [x,h,n] of [[1326,34,8],[1374,44,10],[1401,27,6],[1437,36,9],[1506,30,8],
      [1540,22,6],[1582,39,11],[1627,32,7],[1654,45,10],[1698,43,11],[1731,24,6],[1777,37,9]]){
    for(let i=0;i<n;i++)blade(x+rand()*13-6,h*(.45+.68*rand()),(i/(n-1)-.5)*1.84,
      6*rand(),i%3===1);
  }
  for(const [x,h,n] of [[1348,19,6],[1385,24,7],[1424,19,6],[1482,17,6],[1525,21,7],
      [1562,22,6],[1606,26,9],[1638,21,6],[1675,31,9],[1712,18,7],[1755,21,5],[1798,24,6]]){
    for(let i=0;i<n;i++)bloom(x+rand()*21-10,h*(.37+.71*rand()),(i/(n-1)-.5)*.81,rand()*tau);
  }
  const flutter=`
    attribute vec2 anchor;
    vec3 wave(inout vec3 p,vec4 tag){
      float x=anchor.x;
      vec4 w=bedState(x);
      float h=tag.y,phase=tag.z;
      float t=clamp((p.y-anchor.y)/h,0.,1.25);
      float a=sin(clock*1.1+phase+.033*x-t*1.8)*.12;
      float bend=a+(w.x-.07*w.y*t)*.77;
      p.x+=bend*t*t*h*.79;
      p.y-=t*t*h*.29*bend*bend;
      return vec3(t,w.w,w.z);
    }`;
  surface(plants,marks,links,flutter+`
    varying vec3 color;
    varying float stripU;
    void main(){
      vec3 p=position,w=wave(p,tag);
      stripU=tag.w;
      float v=clamp(w.x,.0,1.);
      float glint=.55+.45*sin(p.y*.36+tag.z+clock*.88);
      float rim=(.68+.44*glint+.27*tag.w)*(.22+v);
      color=mix(vec3(.012,.051,.13),tag.x<.5?vec3(.03,.52,.49):vec3(.22,.19,.69),rim);
      color+=vec3(.19,.53,.43)*w.y*v*v;
      if(tag.x>1.5){
        float species=.5+.5*sin(anchor.x*.13+tag.z*.46);
        vec3 tip=mix(vec3(.94,.24,.56),vec3(1.,.41,.11),species);
        color=mix(vec3(.044,.035,.18),tip,.39*v);
        if(tag.x>2.5)color+=tip*(.17+.49*glint);
        color+=mix(vec3(.28,.36,.44),vec3(.44,.39,.1),species)*v*w.y;
      }
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,`
    varying vec3 color;
    varying float stripU;
    void main(){
      float edge=pow(abs(stripU),3.)+.37*exp(-abs(stripU)*10.);
      gl_FragColor=vec4(color*(.72+.54*edge),1.);
    }`,roots);
  function dots(xyz,tags,vs,fs,additive){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('tag',new T.Float32BufferAttribute(tags,4));
    if(additive)g.setAttribute('anchor',new T.Float32BufferAttribute(cores,2));
    const m=new T.Points(g,new T.ShaderMaterial({uniforms:u,depthWrite:false,transparent:true,
      blending:additive?T.AdditiveBlending:T.NormalBlending,
      vertexShader:base+'uniform float height;attribute vec4 tag;'+vs,fragmentShader:fs}));
    m.frustumCulled=false;m.renderOrder=additive?5:4;root.add(m);
    return m;
  }
  dots(lights,buds,flutter+`
    varying vec3 tint;
    void main(){
      vec3 p=position,w=wave(p,tag);
      float flash=w.y*(.78+.22*sin(tag.z+clock*3.));
      float f=.45+.23*sin(tag.z+clock*.91);
      vec3 hue=mix(vec3(1.17,.33,.67),vec3(1.32,.68,.12),.5+.5*sin(anchor.x*.13+tag.z*.46));
      tint=hue*f+vec3(.81,.85,.54)*flash;
      vec4 view=viewMatrix*vec4(p+vec3(0.,0.,.32),1.);
      gl_Position=projectionMatrix*view;
      gl_PointSize=clamp(tag.w*(9.+5.*flash)*height*.5*projectionMatrix[1][1]/(-view.z),2.,48.);
    }`,`
      varying vec3 tint;
      void main(){
        vec2 q=gl_PointCoord-.5;
        float d=dot(q,q);
        gl_FragColor=vec4(tint,exp(-d*119.)+.082*exp(-d*18.));
      }`,true);

  const sand=[],particles=[];
  for(let j=10;j<26;j++)for(let i=0;i<128;i++){
    const x=profile[i*4]+rand()*4-2;
    sand.push(x,ridge(x),-4.7+rand()*2);
    particles.push((i+.5)/128,(j+.5)/26,rand(),j>=24?1:0);
  }
  const cloud=dots(sand,particles,`
    varying vec4 tint;
    varying vec2 seed;
    void main(){
      vec4 g=texture2D(bed,tag.xy);
      vec3 p=position+vec3(g.xy,0.);
      vec4 view=viewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*view;
      float f=smoothstep(.1,5.,g.y)*(1.-smoothstep(43.,71.,g.y));
      float coarse=tag.z;
      float r=1.5+coarse*1.81;
      tint=vec4(mix(vec3(.72,.87,.96),vec3(1.68,1.1,.46),coarse),f*.86);
      if(tag.w>.5){
        r=18.+coarse*24.+g.y*.43;
        tint=vec4(.74,.62,.48,f*.174);
      }
      seed=vec2(coarse,tag.w);
      gl_PointSize=clamp(r*height*.5*projectionMatrix[1][1]/(-view.z),1.,65.);
      if(f<=.0)gl_Position=vec4(2.,2.,2.,1.);
    }`,`
    uniform sampler2D noise;
    varying vec4 tint;
    varying vec2 seed;
    void main(){
      vec2 q=gl_PointCoord-.5;
      float alpha=tint.a*exp(-dot(q,q)*10.);
      if(seed.y>.5)alpha*=.36+texture2D(noise,q*.76+seed.x).r;
      gl_FragColor=vec4(tint.rgb,alpha);
    }`,false);

  function reset(){fresh=true;last=null;}
  function update(time,t,h,width,current,enabled){
    const cam=S.SU.uCam.value;
    root.visible=cam.x+width*.5>1190&&cam.x-width*.5<1870&&cam.y< -436;
    u.clock.value=t;u.height.value=h;
    const dt=last===null?.016:Math.min(.05,time-last);
    last=time;
    shared.respond.value=cloud.visible=!!(root.visible&&enabled&&sim);
    if(!shared.respond.value){if(dt>0)fresh=true;return;}
    if(dt<=0)return;
    sim.uniforms.field.value=current.flow.vel;
    sim.uniforms.dt.value=dt;sim.uniforms.fresh.value=fresh;
    shared.bed.value=read.texture;
    pass(sim,write);
    [read,write]=[write,read];
    shared.bed.value=read.texture;fresh=false;
  }
  return {update,reset,shared};
}
