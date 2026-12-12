// Moonbow Geode. All resonance times are measured from the shell's reply.
// Keep optical depth distinct from the x/y coordinates of the swimming plane.
function createGeode(T,S,Z,flowRect){
  const root=new T.Group(),pod=new T.Group(),rand=Z.mulberry(372109);
  const slot=value=>({value}),cam=S.SU.uCam.value;
  const u={storm:S.SU.storm,seaLife:S.SU.seaLife,seaRay:S.SU.seaRay,clock:S.SU.uTime,cam:S.SU.uCam,noise:S.SU.tNoise,age:slot(-20),
    source:slot(new T.Vector2()),tide:slot(null),moving:slot(false),flowRect,
    beat:slot(0),worldEye:slot(new T.Vector3())};
  root.add(pod);S.scene.add(root);
  const common=`
    ${deepSkyGLSL}
    uniform sampler2D noise;
    uniform float clock,age,beat;
    uniform vec3 cam,worldEye;
    uniform vec2 source;
    float n(vec2 p){return texture2D(noise,p).r;}
    float bell(float x){return exp(-x*x);}
    vec2 projectPoint(vec3 p){return mix(cam.xy,p.xy,250./(250.-p.z));}
    float ring(vec2 p){
      float dt=age-1.08-length(p-source)/159.;
      return smoothstep(-.075,.07,dt)*exp(-max(dt,0.)*2.43);
    }
  `;
  function mesh(parent,g,vs,fs,order=0,kind=T.Mesh){
    const mat=new T.ShaderMaterial({uniforms:u,vertexShader:common+vs,fragmentShader:common+fs,
      transparent:!!order,depthWrite:!order,side:T.DoubleSide,
      blending:order>0?T.AdditiveBlending:T.NormalBlending});
    mat.forceSinglePass=true;
    const m=new kind(g,mat);m.frustumCulled=false;m.renderOrder=order;
    parent.add(m);return m;
  }
  // Shallow oblique rays and three separate ridges. The transition belongs
  // to the swim plane so that perspective changes cannot open a vertical gap.
  mesh(root,new T.PlaneGeometry(3280,1770),`
    varying vec2 pos;
    void main(){
      vec3 p=position+vec3(3050.,-815.,-360.);
      pos=p.xy;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,`
    varying vec2 pos;
    void main(){
      vec2 map=mix(cam.xy,pos,250./610.);
      if(map.x<2500.||map.x>=3450.)discard;
      vec2 p=pos-vec2(3015.,-811.);
      float t=clock*.012;
      float cloud=n(p*.0016+vec2(t*.32,t*.14));
      float haze=n(p*.0051+vec2(.0,-t*.91));
      float h=smoothstep(-340.,305.,p.y);
      float u=p.x-slant(.45)*p.y+39.*cloud;
      float sun=bell((u+102.)*.0034);
      float shaft=n(vec2(u*.0055,t*.41))+.38*n(vec2(u*.028,t*.78));
      vec3 c=mix(vec3(.012,.008,.069),vec3(.163,.031,.29),cloud*(1.1-h));
      float arch=exp(-length((p-vec2(-34.,170.))*vec2(.00186,.0025)));
      c+=vec3(.006,.41,.44)*arch*(.42+cloud+.46*haze);
      c*=1.-seaLife.z*.42;
      c+=deepRay(vec3(.085,.86,.63))*sun*(.125+.93*shaft*shaft)*h*(.62+.7*cloud);
      c+=vec3(.31,.065,.49)*bell((p.x-244.)*.006)*(.18+haze)*(.27+h);
      for(int j=0;j<3;j++){
        float i=float(j);
        float x=p.x+(cam.x-3015.)*(.13+.16*i)+p.y*(.081-.104*i)+129.*i;
        float f=x/(104.-16.*i),id=floor(f);
        float a=n(vec2(id*.217+.3*i,.24+i*.31));
        float tip=-305.-i*67.+min(318.,.65*abs(p.x))+177.*a+79.*cloud;
        tip-=abs(fract(f)-.53)*100.;
        vec3 far=mix(vec3(.07,.062,.185),vec3(.036,.21,.229),a)*(.98-.27*i);
        far+=vec3(.13,.34,.31)*sun*(.52-.16*i);
        far*=.71+.41*step(.53,fract(f));
        c=mix(c,far,1.-smoothstep(-4.,6.,p.y-tip));
        c+=vec3(.098,.16,.23)*exp(-abs(p.y-tip)*.08)*a;
      }
      c+=vec3(.041,.58,.52)*bell((p.y+283.)*.0085)*(.17+.81*haze)*arch;
      c+=vec3(.12,.071,.43)*ring(map)*(.26+.65*haze);
      gl_FragColor=vec4(c,smoothstep(2500.,2715.,map.x));
    }`,-1);

  // Prismatic columns, built from six side facets and an offset termination.
  // Each point used for facet highlights is also the tip of a real prism.
  const xyz=[],tags=[],sparks=[],keys=[];
  function crystal(x,y,z,r,h,lean,sign,seed){
    const a=rand()*.65,v=rand()*.48+.37, skew=.38*(rand()-.5);
    const tone=seed+.23*rand(),top=[x+h*lean+r*skew,y+sign*h,z+r*.27];
    function corner(j,t){
      const b=a+j*1.04719755;
      return [x+h*t*lean+r*Math.cos(b)*(1.17-.32*t),y+sign*h*t,z+.85*r*Math.sin(b)];
    }
    function emit(p,f,t,edge){
      xyz.push(...p);tags.push(f,t,edge,tone);
    }
    const neck=1-Math.min(.48,1.43*r/h);
    for(let j=0;j<6;j++){
      const b=corner(j,0),c=corner(j+1,0),d=corner(j,neck),e=corner(j+1,neck);
      const f=.16+.38*(1+Math.cos(a+(j+.5)*1.0472-1.89))+.23*Math.sin(j*13.+v*23.);
      emit(b,f,0,0);emit(c,f,0,1);emit(d,f,neck,0);
      emit(c,f,0,1);emit(e,f,neck,1);emit(d,f,neck,0);
      const cap=f*.31+.37+.41*Math.cos(a+j*1.0472+.1);
      emit(d,cap,neck,0);emit(e,cap,neck,1);emit(top,cap,1,.5);
    }
    if(h>25){sparks.push(...top);keys.push(rand(),r,sign);}
  }
  // The far wall projects from behind the shell. Only the rim clusters can
  // cross in front of its trailing arms. Leave the silhouette clear at spawn.
  function cluster(x,y,z,h,sign,tone,count){
    for(let i=0;i<count;i++){
      const a=i?(rand()-.5)*2:0;
      const l=i?h*(.21+.57*rand())*(1-.22*Math.abs(a)):h;
      crystal(x+a*h*.27,y+sign*(rand()-.78)*12,z-18*rand(),l*(.061+rand()*.102),
        l,a*.57+.21*Math.sin(x*.143),sign,tone);
    }
  }
  for(let i=0;i<29;i++){
    const x=2485+39*i+rand()*37;
    cluster(x,-1100+rand()*68,-186-rand()*91,69+rand()*122,1,.26+.48*rand(),5);
  }
  for(const [x,h,t] of [[2621,34,.06],[2704,47,.28],[2768,61,.62],[2836,116,.19],
    [2898,76,.73],[2963,60,.16],[3012,43,.6],[3079,79,.08],[3154,99,.58],
    [3223,141,.15],[3272,102,.71],[3330,69,.08],[3390,83,.48]]){
    const low=-Z.basinFloor(x);
    cluster(x,low-12,-20,h*1.24,1,t,11);
    cluster(x+24,low-16,-5,h*.73,1,1-t,8);
    cluster(x-16,-Z.basinRoof(x-16)+16,-40,h*.8,-1,t,7);
  }
  // Older spires form two wings behind the animal and glow from within.
  for(const [x,y,z,h,t] of [[2786,-954,-113,222,.18],[2848,-990,-139,243,.85],
    [2914,-991,-109,106,.24],[3003,-991,-108,110,.77],[3096,-990,-119,96,.12],
    [3192,-1005,-122,179,.68],[3250,-969,-133,213,.16],[3298,-928,-125,246,.6]]){
    cluster(x,y,z,h,1,t,10);
  }
  for(let i=0;i<78;i++){
    const x=2570+rand()*846,dir=i%4?1:-1;
    const y=dir>0?-Z.basinFloor(x):-Z.basinRoof(x);
    cluster(x,y-dir*5,-4,9+23*rand(),dir,.08+.84*rand(),4);
  }
  const mineral=new T.BufferGeometry();
  mineral.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  mineral.setAttribute('facet',new T.Float32BufferAttribute(tags,4));
  mesh(root,mineral,`
    attribute vec4 facet;
    varying vec4 f;
    varying vec3 p;
    void main(){
      f=facet;p=position;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,`
    varying vec4 f;
    varying vec3 p;
    void main(){
      float a=n(p.xy*.0039),b=n(p.xy*.029),glint=ring(projectPoint(p));
      float cut=.5+.5*sin(p.y*.33+p.x*.21+a*6.);
      float edge=pow(abs(2.*f.z-1.),9.);
      float shin=pow(max(.0,cos(.047*p.x+.038*p.y+1.8*clock+4.*a)),12.);
      float hi=smoothstep(.24,1.,f.y);
      float bevel=1.-smoothstep(.0,.068,min(f.z,1.-f.z));
      float fracture=smoothstep(.925,.99,cos(.75*p.y-.54*p.x+12.*a));
      vec3 base=mix(vec3(.006,.53,.56),vec3(.408,.117,.83),smoothstep(.19,.83,f.w));
      vec3 c=base*(.023+.19*f.x+.43*hi*f.x*f.x)*(.71+.46*b+.14*cut);
      c+=mix(vec3(.15,.96,.77),vec3(.54,.43,1.),f.w)
        *(.02+.43*hi)*(.4+edge*1.5+shin*.96)*max(f.x,0.);
      c+=vec3(.46,.8,.93)*pow(f.y,14.)*(.41+shin);
      c+=base*max(.0,f.x)*(.46*bevel+.094*fracture);
      c*=.26+.79*smoothstep(.02,.44,f.y);
      c+=vec3(.19,.58,.87)*seaLife.z*hi*(.21+shin)*(.33+edge);
      c+=glint*hi*vec3(1.79,.65,.18)*(.55+edge+.47*cut);
      c=mix(c,vec3(.049,.093,.166)+base*.12,smoothstep(77.,265.,-p.z)*.84);
      gl_FragColor=vec4(c,1.);
    }`);
  const lights=new T.BufferGeometry();
  lights.setAttribute('position',new T.Float32BufferAttribute(sparks,3));
  lights.setAttribute('key',new T.Float32BufferAttribute(keys,3));
  mesh(root,lights,`
    attribute vec3 key;
    varying vec3 tint;
    void main(){
      float v=ring(projectPoint(position));
      float echo=pow(.5+.5*cos(key.x*51.+clock*1.72),7.);
      tint=mix(vec3(.22,.84,1.),vec3(1.72,.77,.26),v)*(.12+.62*echo+v)*smoothstep(-245.,-80.,position.z);
      gl_Position=projectionMatrix*viewMatrix*vec4(position+vec3(0.,0.,1.),1.);
      gl_PointSize=5.+(echo+v)*min(33.,key.y*2.);
    }`,`varying vec3 tint;
    void main(){
      vec2 d=gl_PointCoord-.5;
      gl_FragColor=vec4(tint,exp(-dot(d,d)*22.)*.34+exp(-dot(d,d)*232.)*.88);
    }`,4,T.Points);
  // Sparse, drifting chips pick up the same projected wave as the tips.
  const mist=new T.BufferGeometry(),chips=[];
  for(let i=0;i<362;i++)chips.push(2630+790*rand(),-1020+396*rand(),-9-142*rand());
  mist.setAttribute('position',new T.Float32BufferAttribute(chips,3));
  mesh(root,mist,Z.fieldUV+`
    uniform sampler2D tide;
    uniform bool moving;
    varying vec3 tint;
    void main(){
      float a=position.x*.35;
      vec3 p=position;
      p.x+=7.*sin(clock*.34+a);
      p.y+=14.*sin(clock*.41+position.z*.72);
      vec2 q=swimUV(projectPoint(p));
      if(moving && max(abs(q.x-.5),abs(q.y-.5))<.5)
        p.xy+=clamp(texture2D(tide,q).xy*.56,vec2(-14.),vec2(14.));
      float v=ring(projectPoint(p));
      float c=pow(.5+.5*sin(a*23.+clock*1.93),6.);
      tint=vec3(.29,.89,.76)*(.07+.49*c)+v*vec3(1.7,.69,.19);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      gl_PointSize=1.+c+1.4*v;
    }`,`varying vec3 tint;
    void main(){gl_FragColor=vec4(tint,1.);}`,5,T.Points);
  return createNautilus(T,S,Z,root,pod,u,mesh);
}
