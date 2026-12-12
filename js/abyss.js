// 星環の淵. Local X/Y are authored at the swimming plane. Depth is real:
// at the home perspective the body makes a single loop; the coils slide
// past one another when the diver moves. No camera-facing sprite for the fish.
function createAbyss(T,S,Z){
  const x=5080,y=-802,rand=Z.mulberry(180412);
  const root=new T.Group(),animal=new T.Group();
  S.scene.add(root);root.add(animal);
  const V=T.Vector3,slot=value=>({value});
  const u={...S.SU,origin:slot(new T.Vector2(x,y)),clock:slot(0),age:slot(-20),
    noise:S.SU.tNoise,scalePx:slot(1),gaze:slot(new T.Vector2()),glow:slot(1),cascade:slot(0)};
  const common=`
    ${deepSkyGLSL}
    uniform float clock,age,scalePx,glow,cascade;
    uniform vec2 origin,gaze;
    uniform sampler2D noise;
    float sq(float v){return v*v;}
    float bell(float v){return exp(-v*v);}
    float n(vec2 p){return texture2D(noise,p).r;}
    float beat(float s){return bell((age-.0044*s)*1.8);}
    float song(float s){
      float a=age-.0044*s;
      return glow*max(cascade,smoothstep(-.17,.18,a)*exp(-max(a-.7,0.)*.26));
    }
    vec3 water(vec3 a){return vec3(origin+a.xy*(1.-a.z/250.),a.z);}
  `;
  function mesh(parent,g,vert,frag,order=0,ctor=T.Mesh){
    const mat=new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,
      vertexShader:common+vert,fragmentShader:common+frag,
      transparent:!!order,depthWrite:!order,blending:order?T.AdditiveBlending:T.NormalBlending});
    mat.forceSinglePass=true;
    const obj=new ctor(g,mat);obj.renderOrder=order;obj.frustumCulled=false;parent.add(obj);
  }
  // Batched parametric surfaces. The same deformation is applied to all
  // attached fins, scales, barbels and the eye, including in photo mode.
  function batch(){
    const pos=[],data=[],aux=[],indices=[];
    function sheet(rows,cols,sample){
      const start=pos.length/3;
      for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
        const [px,py,pz,s,f,a,b,r,h,k]=sample(j/rows,i/cols);
        pos.push(px,py,pz);data.push(s,f,a,b);aux.push(r,h,k);
        if(i<cols&&j<rows){
          const m=start+j*(cols+1)+i;
          indices.push(m,m+1,m+cols+1,m+1,m+cols+2,m+cols+1);
        }
      }
    }
    function geometry(){
      const g=new T.BufferGeometry();
      for(const [key,a,d] of [['position',pos,3],['mark',data,4],['extra',aux,3]])
        g.setAttribute(key,new T.Float32BufferAttribute(a,d));
      g.setIndex(indices);return g;
    }
    return {sheet,geometry};
  }
  const solid=batch(),veil=batch(),pi=Math.PI;
  // x, y, depth, sectional radius. The jaw and cranium use tighter stations.
  const path=[
    [-166,-9,-88,.4],[-164,-8,-88,8],[-155,-8,-88,15],[-130,-7,-88,22],
    [-111,-3,-88,29],[-85,4,-88,43],[-56,9,-88,52],[-18,13,-89,55],
    [30,20,-92,47],[90,32,-104,39],[165,38,-122,33],[238,25,-129,31],
    [291,-13,-126,29],[292,-67,-125,27],[237,-115,-119,26],[149,-137,-110,25],
    [29,-127,-100,24],[-78,-119,-93,23],[-196,-135,-100,22],[-283,-110,-117,21],
    [-320,-44,-144,20],[-296,39,-169,19],[-218,106,-194,17],[-103,140,-217,15],
    [27,144,-236,13],[134,126,-249,11],[202,95,-265,9],[210,59,-275,7],
    [198,16,-288,5],[168,-20,-301,3],[101,-39,-325,.3]
  ];
  const end=path.length-1,clamp=v=>Math.min(1,Math.max(0,v));
  const length=[-94];
  for(let i=1;i<=end;i++)length.push(length[i-1]+Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]));
  function interp(q,k){
    const i=Math.min(end-1,Math.floor(q)),t=q-i;
    const a=path[Math.max(i-1,0)][k],b=path[i][k],c=path[i+1][k],d=path[Math.min(end,i+2)][k];
    return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
  }
  function cross(q){
    const i=Math.min(end-1,Math.floor(q)),a=Math.max(0,q-.01),b=Math.min(end,q+.01);
    const dx=interp(b,0)-interp(a,0),dy=interp(b,1)-interp(a,1),l=Math.hypot(dx,dy);
    return {px:interp(q,0),py:interp(q,1),z:interp(q,2),r:interp(q,3),
      s:length[i]+(length[i+1]-length[i])*(q-i),nx:-dy/l,ny:dx/l};
  }
  solid.sheet(300,32,(t,v)=>{
    const {px,py,z,r,s,nx,ny}=cross(t*end);
    const h=Math.cos(v*pi*2),k=Math.sin(v*pi*2);
    return [px+nx*r*h,py+ny*r*h,z+r*k*1.13,s,0,h,k,ny,-nx,r];
  });
  // A pleated dorsal sail, followed by a translucent paired tail.
  for(const side of [1,-1]){
    veil.sheet(244,6,(t,v)=>{
      const q=5.35+t*(end-5.35),{px,py,z,r,s,nx,ny}=cross(q);
      const amp=side>0?1:.39;
      const h=amp*clamp(t*23)*clamp((1-t)*14)*(15+6*Math.sin(s*.029)+26*Math.exp(-((q-7)**2)*.26)+2.6*Math.cos(s*.38));
      const d=(r*.89+v*h)*side,w=v*(.82*h+3);
      return [px+nx*d+ny*w,py+ny*d-nx*w,z+5+v*h*.16,s,1,v,s*.085,v*h*.125,side,.1];
    });
  }
  function ribbon(points,radius,s0,s1,kind,flex,ink,part=veil){
    const curve=new T.CatmullRomCurve3(points.map(v=>new V(...v)));
    part.sheet(56,kind===3?2:7,(t,v)=>{
      const p=curve.getPoint(t),d=curve.getTangent(t);
      const f=typeof radius==='function'?radius(t):radius*(.08+.92*(1-t));
      const h=(v*2-1)*f;
      return [p.x-d.y*h,p.y+d.x*h,p.z-2*Math.abs(v-.5)*f*.23,
        s0+t*(s1-s0),kind,v,t,t*t*flex,ink,f];
    });
  }
  // Swept, ribbed opercular fins and bifurcated streamers.
  for(const sign of [-1,1]){
    const top=sign>0;
    ribbon(top?[[-47,15,-46],[-9,38,-26],[58,67,-14],[133,83,-63]]:
      [[-31,0,-41],[15,-31,-19],[76,-73,-40],[154,-59,-87]],
      t=>(top?16:25)*Math.sin(t*pi)**.72,29,206,2,9*sign,top?.3:.75);
    ribbon([[162,-17,-290],[110,sign*12-38,-284],[43,sign*20-43,-251],[14,sign*27-39,-233]],
      t=>18*Math.sin(t*pi),length[end]-45,length[end],2,16*sign,.35);
  }
  // The eye is a shallow corneal dome with an amber limbus.
  const ex=-71,ey=16,ez=-15;
  solid.sheet(18,64,(t,v)=>{
    const a=v*pi*2,dx=Math.cos(a)*t,dy=Math.sin(a)*t;
    return [ex+dx*22,ey+dy*20+dx*2,ez-16*t*t,0,4,dx,dy,0,0,0];
  });
  // Raised brow, jaw crease, sweeping cheek plates, and long feelers.
  ribbon([[-106,14,-39],[-88,34,-27],[-61,38,-26],[-31,48,-34],[21,79,-59],[75,100,-61]],
    t=>5.5*Math.sin(pi*t)**.56,0,98,3,5,.5,solid);
  ribbon([[-166,-12,-78],[-145,-12,-59],[-117,-13,-43],[-94,-10,-28],[-71,-6,-26]],
    t=>.42+1.25*Math.sin(pi*t),-80,0,3,0,-1,solid);
  for(let i=0;i<4;i++){
    ribbon([[-51+i*9,13-i*3,-28],[-11+i*11,25-i*9,-15],[27+i*13,48-i*20,-25],[92+i*15,69-i*29,-39]],
      t=>.4+3.8*Math.sin(pi*t)**1.3,22+i*8,160+i*11,3,6,.18+i*.14,solid);
  }
  for(let i=0;i<3;i++){
    ribbon([[-128+i*15,-18-i*3,-52],[-153,-28-i*3,-39],[-213-i*10,-27+i*14,-41],
      [-245-i*14,13+i*14,-54],[-216-i*20,66+i*8,-77],[-131-i*27,76+i*10,-107]],
      1.64-i*.4,-64,218,3,12+i*3,.32+i*.3,solid);
    ribbon([[-86,32,-48],[-57,58,-51],[-8,81-i*9,-72],[56,93-i*15,-81],[105+i*21,124-i*18,-106]],
      1.8-i*.24,0,134,3,7+i*3,.14+i*.35,solid);
  }
  const vert=`
    attribute vec4 mark;
    attribute vec3 extra;
    varying vec4 m;
    varying vec3 e,local;
    void main(){
      m=mark;e=extra;
      vec3 p=position;
      float s=max(0.,m.x-8.);
      float wave=.011*s;
      float f=smoothstep(0.,380.,s);
      float flex=m.y>.5&&m.y<3.5?e.x:0.;
      p.x+=5.*sin(clock*.46-wave*.57)+f*6.*sin(clock*.73-wave*.74);
      p.y+=(4.+8.*f)*cos(clock*.69-wave)+flex*sin(clock*1.53-wave*1.24+position.x*.018);
      p.y+=beat(m.x)*smoothstep(12.,230.,s)*5.;
      p.z+=f*14.*sin(clock*.55-wave*.65);
      local=p;
      gl_Position=projectionMatrix*viewMatrix*vec4(water(p),1.);
    }`;
  const shade=`
    varying vec4 m;
    varying vec3 e,local;
    const vec3 gold=vec3(1.86,.69,.132),ice=vec3(.18,1.38,1.66);
    float speck(vec2 q,float radius){
      vec2 id=floor(q);
      vec2 v=fract(q)-.22-.56*vec2(n(id*.077),n(id.yx*.29));
      return (1.-smoothstep(radius*.5,radius+.05,length(v)))*step(.61,n(id*.134));
    }
    vec3 iris(vec2 q){
      float r=length(q);
      float lid=1.-.92*pow(max(0.,sin(clock*.52-1.47)),220.)*(1.-song(0.));
      float openLid=mix(.77,1.,smoothstep(0.,.45,age))*lid;
      vec2 g=q+gaze*.095;
      float a=atan(g.y,g.x),d=length(g);
      vec2 ray=vec2(cos(a),sin(a));
      float stria=.47*n(ray*.77+d*.085)+.31*n(ray*.24-d*.057)+.22*n(ray*.088+clock*.004);
      float light=song(0.);
      float resolve=smoothstep(.55,2.5,scalePx);
      float fiber=.5+.5*resolve*sin(56.*a+sin(21.*a)+4.*stria+5.*d);
      float shards=smoothstep(.12,.94,stria*.48+fiber*.52);
      vec3 c=mix(vec3(.48,.089,.004),vec3(1.74,.91,.143),shards);
      c*=(.63+.38*sin(d*7.-.6)+.25*light)*(.69+.31*smoothstep(.09,.4,d));
      c+=vec3(.75,.31,.068)*bell((d-.55)*37.)*shards;
      float pupil=length(g*vec2(2.7+light*1.45,1.))- (.56-.14*light);
      c+=vec3(1.14,.64,.15)*bell(pupil*37.);
      c=mix(vec3(.003,.008,.035),c,smoothstep(-.022,.014,pupil));
      c=mix(c,vec3(.018,.014,.051),smoothstep(.62,.78,r));
      c+=gold*bell((r-.72)*48.)*.58;
      c+=vec3(.34,.79,.91)*bell((r-.79)*32.);
      c+=vec3(.21,.47,.56)*smoothstep(.09,.66,q.y);
      c+=vec3(3.,3.,2.5)*(bell(length(q-vec2(-.29,.35))*10.)+.46*bell(length(q-vec2(-.1,.45))*28.));
      float crease=abs(q.y)+(q.x*q.x)*.6-.82*openLid;
      c=mix(c,vec3(.012,.045,.096)+ice*.14*bell(crease*22.),smoothstep(-.01,.02,crease));
      return c+ice*bell((r-.94)*33.)*.51;
    }
  `;

  mesh(animal,solid.geometry(),vert,shade+`
    void main(){
      float s=m.x,h=m.z,k=m.w,lit=song(s);
      vec3 col;
      if(m.y>3.5){
        col=iris(m.zw);
      }else if(m.y>2.5){
        float edge=abs(h-.5)*2.;
        col=mix(ice,gold,e.y)*(.16+.35*(1.-edge)+.35*lit+bell((k-.78)*14.)*.5);
        if(e.y<0.)col=vec3(.012,.014,.045)+vec3(.25,.47,.48)*step(h,.18);
      }else{
        float r=e.z;
        vec2 q=vec2(s,h*r);
        float grain=n(q*.004+clock*.003);
        float striae=n(q*vec2(.0017,.018)+grain*.023);
        float up=h*e.x,back=abs(k);
        float rim=pow(max(0.,1.-back),2.);
        float shine=bell((up-.64)*4.)*(.19+grain*.86);
        vec3 deep=vec3(.011,.026,.093);
        vec3 scales=mix(vec3(.023,.07,.18),vec3(.031,.44,.54),.46+grain*.52);
        col=mix(scales,deep,smoothstep(-.06,.72,h));
        col+=vec3(.1,.26,.28)*striae*striae;
        col+=vec3(.59,.64,.59)*smoothstep(.31,.95,-h)*(.63+.52*grain);
        col*=.53+.37*back+.24*up;
        col+=deepRay(vec3(.17,.64,.83))*(.46*shine+rim*(.71+lit)+.12*storm.w);
        // Offset scale rows taper towards the tail. Preserve quiet skin
        // around the cornea, where the lines would compete with the iris.
        vec2 uv=vec2(s*.133,h*5.4);
        uv.x+=.5*mod(floor(uv.y),2.);
        vec2 cell=fract(uv);
        float edge=cell.x-.28*(1.-sq(cell.y*2.-1.));
        float contrast=smoothstep(1.,99.,s)*smoothstep(5.,21.,r);
        col+=vec3(.11,.29,.26)*contrast*bell(edge*9.)*(.31+striae+lit);
        float spots=speck(q/7.,.09);
        col+=vec3(.67,1.32,1.37)*spots*(.61+.39*sin(s*.23+clock*1.5))*(.55+lit);
        float lane=h-.14*sin(s*.043);
        float dots=bell((fract(s*.065)-.5)*7.)*bell(lane*9.);
        float seams=bell((abs(lane)-.31)*44.);
        vec3 hue=mix(ice,gold,smoothstep(.14,.8,lit));
        col+=smoothstep(0.,38.,s)*hue*(dots*(1.24+lit)+seams*(.28+lit)+lit*.26);
        col+=vec3(.07,.27,.38)*smoothstep(-21.,70.,s)*bell((lane-.44)*8.);
        float crest=bell((h-.82)*13.)+bell((h+.72)*22.);
        col+=mix(ice,gold,.68)*crest*(.42+lit)*(.28+.64*grain);
        col+=vec3(.22,.097,.034)*beat(s)*glow;
        // Broken nacre flecks around the snout, cool against the warm iris.
        float pearl=.5+.5*cos(s*.27+grain*5.+h*5.);
        float trace=bell((h-.53+.17*cos(s*.061))*34.);
        col+=ice*smoothstep(80.,150.,150.-s)*trace*(.16+pearl*.49);
        col+=vec3(.37,.71,.87)*speck(q*.28,.066)*(.12+.59*grain);
        col*=1.-.31*smoothstep(85.,295.,-local.z);
      }
      gl_FragColor=vec4(col,1.);
    }`);
  mesh(animal,veil.geometry(),vert,shade+`
    void main(){
      float s=m.x,t=m.z;
      float h=m.y>1.5?abs(t*2.-1.):t;
      float rib=m.y>1.5?t*20.+.4*sin(m.w*6.):m.w+.23*t;
      float line=pow(.5+.5*cos(6.283*rib),9.);
      float lit=song(s);
      vec3 tint=mix(vec3(.024,.58,.94),vec3(.62,.19,.94),h);
      tint=mix(tint,gold,.66*lit);
      vec3 c=tint*(.17+line*.77+.14*lit)+ice*.57*bell((h-.94)*29.);
      c+=gold*line*bell((h-.94)*13.)*(.5+lit);
      gl_FragColor=vec4(c,.67-.14*h);
    }`,1);
  // Light through the far opening. Stagger pillars so the silhouettes
  // crossing the ring move at different rates when the camera pans.
  mesh(root,new T.PlaneGeometry(6700,3300),`
    varying vec2 q;
    void main(){
      q=position.xy/3.24;
      gl_Position=projectionMatrix*viewMatrix*vec4(water(vec3(q,-560.)),1.);
    }`,`
    varying vec2 q;
    uniform vec3 uCam;
    void main(){
      if(uCam.x+(origin.x+q.x*3.24-uCam.x)/3.24<4359.)discard;
      float grain=n(q*.003+vec2(0.,clock*.005));
      float sky=smoothstep(-221.,178.,q.y);
      float x=(q.x-slant(.36)*q.y+8.*grain)/(1.-clamp(q.y*.0015,-.35,.45));
      float gap=bell((x+124.)*.005);
      float ray=n(vec2(x*.008,clock*.008));
      float light=n(vec2(x*.029+grain*.036,clock*.012));
      vec3 key=deepRay(vec3(.047,.58,.89));
      vec3 c=mix(vec3(.004,.008,.044),vec3(.022,.082,.24),sky);
      c+=vec3(.082,.016,.16)*grain*(.38+sky);
      c+=key*gap*(.31+.79*sky)*(.16+ray*ray+light*light*.41+bell((x+140.)*.02)*.43);
      c+=vec3(.033,.28,.31)*bell(length((q+vec2(100.,64.))*vec2(.005,.008)));
      float wake=bell((age-9.)*.68);
      // A second, curved curtain of light slowly crosses the distant water.
      float ribbon=q.y*.011+sin(q.x*.013+clock*.23)*.48;
      float waterVeil=n(vec2((q.x+q.y*.2)*.013,ribbon*.06+clock*.013));
      vec3 violet=mix(vec3(.063,.032,.31),vec3(.056,.54,.52),.5+.5*sin(q.x*.016-clock*.33));
      c+=violet*waterVeil*bell((ribbon-.32)*1.35)*(.28+1.7*wake);
      c+=vec3(.14,.045,.34)*bell(length((q-vec2(225.,0.))*vec2(.007,.011)));
      for(int i=0;i<3;i++){
        float j=float(i);
        float f=q.x*.019+j*15.+q.y*.001;
        float pillar=n(vec2(floor(f)*.077,.28+j*.15));
        float h=-173.-j*38.+97.*pillar+.17*abs(q.x)+grain*18.+11.*cos(f*4.);
        c=mix(c,c*.32+vec3(.011,.037,.077),1.-smoothstep(h-3.,h+3.,q.y));
      }
      gl_FragColor=vec4(c,1.);
    }`);
  // Rock columns occupy different depths, with narrow breaks of borrowed
  // light on the side facing the fissure. Keep the central silhouette clear.
  const cliffs=batch(),sparks=[],sparkKeys=[];
  for(let i=0;i<109;i++){
    const side=i%2===0?1:-1;
    const rear=i<77;
    const px=side*(rear?rand()*728:350+rand()*285);
    const z=rear?-405-92*rand():-9-80*rand();
    const py=rear?-190+rand()*98+Math.abs(px)*.13:-150+rand()*152;
    const w=8+rand()*25,lean=side*(.01+rand()*.24),face=rand();
    const top=[0,rand()*11,rand()*11,-4-rand()*9];
    const taper=Array.from({length:10},()=>.93+rand()*.22);
    cliffs.sheet(9,3,(t,v)=>{
      const j=Math.round(t*9),k=Math.round(v*3);
      return [px+side*w*(v-.42)*taper[j]+lean*t*248,py+top[k]-t*248,z+Math.sin(v*3)*12,
        t,v,face,side,px,py,z];
    });
    if(i%3===0||!rear)
      for(let j=0;j<7;j++){
        sparks.push(px+side*(rand()-.47)*w,py+2+rand()**3*19,z+21);
        sparkKeys.push(rand(),rand(),-1);
      }
  }
  mesh(root,cliffs.geometry(),`
    attribute vec4 mark;
    varying vec4 m;
    varying vec3 p;
    void main(){
      p=position;m=mark;
      gl_Position=projectionMatrix*viewMatrix*vec4(water(p),1.);
    }`,`
    varying vec4 m;
    varying vec3 p;
    void main(){
      float k=m.z;
      float shaft=(1.-smoothstep(.32,.35,m.y))*(.33+.67*k);
      float top=bell(m.x*24.);
      float cracks=n(p.xy*vec2(.018,.005))*.63+n(p.xy*.027)*.37;
      float glint=top*(.3+.65*cracks)+shaft*(.1+cracks*.45);
      vec3 stone=mix(vec3(.002,.009,.032),vec3(.014,.069,.146),smoothstep(90.,460.,-p.z));
      stone+=deepRay(vec3(.042,.26,.36))*glint;
      stone*=.37+.72*k;
      stone+=vec3(.012,.141,.24)*bell((age-8.6)*1.5)*glint;
      gl_FragColor=vec4(stone,1.);
    }`);

  // Marine snow and three small shoals give a familiar scale at the eye.
  const dust=sparks,key=sparkKeys;
  for(let i=0;i<1380;i++){
    dust.push(rand()*1340-694,rand()*475-237,-rand()*315);
    key.push(rand(),rand(),rand());
  }
  const snow=new T.BufferGeometry();
  snow.setAttribute('position',new T.Float32BufferAttribute(dust,3));
  snow.setAttribute('seed',new T.Float32BufferAttribute(key,3));
  mesh(root,snow,`
    attribute vec3 seed;
    varying vec3 c;
    void main(){
      vec3 p=position;
      p.xy+=vec2(15.*sin(clock*.4+seed.x*62.),12.*cos(clock*.31+seed.y*71.));
      float a=bell((age-length(p.xy-vec2(-71.,16.))*.017)*1.14);
      float lift=smoothstep(7.4,9.8,age-1.4*seed.y);
      float fall=smoothstep(10.6,13.5,age-1.4*seed.y);
      float rise=(lift-fall)*step(0.,seed.z);
      p.y+=rise*(32.+seed.z*79.);
      p.x+=rise*19.*sin(p.y*.027+clock);
      if(seed.z<0.)p=position+vec3(1.1*sin(clock*.51+seed.y*91.),1.8*sin(clock*.8+seed.x*62.),0.);
      c=mix(vec3(.16,.59,.81),vec3(1.85,.62,.21),a)*(.39+.29*sin(clock*1.8+seed.z*94.)+a);
      c+=mix(vec3(.21,.84,1.66),vec3(.87,.51,.35),seed.x)*rise*.82;
      if(seed.z<0.)c=vec3(.12,.8,1.26)*(.38+.32*sin(clock+seed.x*36.)+a);
      gl_Position=projectionMatrix*viewMatrix*vec4(water(p),1.);
      gl_PointSize=clamp(scalePx*(seed.z<0.?3.+seed.y*4.:1.+seed.z*3.+a*4.+rise*3.),1.,16.);
    }`,`
    varying vec3 c;
    void main(){gl_FragColor=vec4(c,bell(length(gl_PointCoord-.5)*4.));}`,2,T.Points);
  const fish=batch();
  for(let i=0;i<105;i++){
    const s=rand(),dx=rand()*129,dy=(rand()-.5)*(8.+21.*Math.sin(dx*.023)),g=i%3;
    const px=[-305,-41,139][g]+dx,py=[-86,92,-69][g]+dy;
    fish.sheet(3,1,(t,v)=>[px,py,-6,s,g,t,v,dx,0,0]);
  }
  mesh(root,fish.geometry(),`
    attribute vec4 mark;
    attribute vec3 extra;
    varying float value;
    void main(){
      float s=mark.x,g=mark.y,t=mark.z,signX=g==1.?-1.:1.;
      float a=beat(g*422.+extra.x);
      vec3 p=position;
      float width=t<.1?1.2:t<.5?.16:t<.8?1.15:.05;
      float u=clock*.49+s*.21+g*2.;
      p.x+=signX*(49.*sin(u)+6.*(t-.5)*(s+.51)+a*(s-.5)*29.);
      p.y+=11.*cos(clock*.65+extra.x*.022+g)+width*(mark.w*2.-1.)*(.57+s*.61)
         +1.65*sin(clock*3.+s*21.)+a*(s-.5)*23.;
      value=mark.w*.4+.24*s+.28*cos(clock*1.8+s*25.)+a;
      gl_Position=projectionMatrix*viewMatrix*vec4(water(p),1.);
    }`,`
    varying float value;
    void main(){gl_FragColor=vec4(mix(vec3(.002,.012,.043),vec3(.78,1.,.94),max(0.,value)),1.);}`);

  const eye=new V(),answer=new V(),jets={a:new T.Vector4(),b:new T.Vector4()};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const times=[0,2.73,5.31,length[end]*.0044],tones=[82.407,123.47,164.81,61.735];
  let arrival=Infinity,born=0,notes=0,jet=null,auto=false,view=0;
  function focus(t){
    const a=t-born,k=1-ez/250;
    return eye.set(x+(ex+5*Math.sin(a*.46))*k,y+(ey+4*Math.cos(a*.69))*k,ez);
  }
  function reset(t){
    born=t;arrival=Infinity;auto=false;view=0;jet=null;
  }
  function pulse(t,px,py,cam,direct){
    if(Number.isFinite(arrival)&&t-arrival<times[3]+3.75)return;
    let dt=0;
    for(let i=0;i<4;i++){
      focus(t+dt);
      const k=250/(250-eye.z);
      dt=Math.hypot(cam.x+(eye.x-cam.x)*k-px,cam.y+(eye.y-cam.y)*k-py)/125;
    }
    if(dt>2.64)return;
    arrival=t+dt;notes=0;auto=direct&&!reduced.matches;
  }
  function fade(t){
    const a=clamp(t);
    return a*a*(3-2*a);
  }
  function tick(t,on,audio){
    if(!on){arrival=Infinity;auto=false;view=0;return;}
    const a=t-arrival;
    if(notes<times.length&&a>=times[notes])
      audio?.event({t:'astral',hz:tones[notes++]});
    const target=auto?fade((a-.76)/4.6)*(1-fade((a-times[3]-1.4)/2.8)):0;
    view=target<view?Math.max(target,view-1/51):target;
  }
  function update(t,w,on,bio,p,zoom,relay){
    const cam=u.uCam.value;
    jet=null;
    root.visible=cam.x+w*.5>4358&&cam.y< -370;
    if(!root.visible)return null;
    animal.visible=on;
    const age=on&&Number.isFinite(arrival)?t-arrival:-20;
    u.clock.value=t-born;u.age.value=age;u.glow.value=bio?1:0;u.scalePx.value=zoom;
    focus(t);
    u.cascade.value=.54*relay(eye.x,eye.y);
    u.gaze.value.set(eye.x-p.x,eye.y-p.y).normalize();
    const k=250/(250-eye.z);
    answer.set(cam.x+(eye.x-cam.x)*k,cam.y+(eye.y-cam.y)*k,age-.24);
    const lift=Math.exp(-(((age-1.15)*1.2)**2));
    if(lift>.01){
      jets.a.set(x-16,y-14,108*lift,-122*lift);
      jets.b.set(x+26,y+32,98*lift,88*lift);
      jet=jets;
    }
    if(cam.x>4360&&bio){
      const cold=S.spurLight.l,warm=S.fanLight.l;
      cold.position.set(x-204,y+43,10);cold.color.setRGB(.12,.66,1);cold.intensity=1.76;
      warm.position.set(answer.x,answer.y,8);warm.color.setRGB(1,.42,.07);
      warm.intensity=on?.75+2.96*Math.max(lift,u.cascade.value):0;
    }
    return on?eye:null;
  }
  return {root,animal,x,y,answer,focus,reset,tick,pulse,update,
    cancelCamera(){auto=false;},get view(){return view;},get age(){return u.age.value;},
    get jet(){return jet;},get tailTime(){return times[3];}};
}
