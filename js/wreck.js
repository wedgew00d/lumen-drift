// Wreck graveyard. All ironwork, corals and distant vessels in one static batch.
function createWreck(T,S,Z,flowRect){
  const root=new T.Group(),rand=Z.mulberry(19496),tau=2*Math.PI;
  S.scene.add(root);
  const slot=value=>({value});
  const u={...S.SU,flowRect,clock:S.SU.uTime,cam:S.SU.uCam,noise:S.SU.tNoise,
    age:slot(-10),awake:slot(0),life:slot(true),tide:slot(null),moving:slot(false),
    torch:slot(new T.Vector4()),source:slot(new T.Vector3()),bio:slot(true),pixels:slot(1)};
  const common=`
    ${deepSkyGLSL}
    uniform float clock,age,awake,pixels;
    uniform bool life,bio;
    uniform vec4 torch;
    uniform vec3 cam,source;
    uniform sampler2D noise;
    float n(vec2 x){return texture2D(noise,x).r;}
    float bell(float x){return exp(-x*x);}
    float passLight(vec2 p){
      float dt=age-length(p-vec2(3890.,-842.))*.0064;
      return smoothstep(-.17,.12,dt)*exp(-max(0.,dt)*.93);
    }
    vec2 atPlane(vec3 p){return cam.xy+(p.xy-cam.xy)*250./(250.-p.z);}
  `;
  function mesh(geom,vs,fs,order=0,kind=T.Mesh,parent=root){
    const mat=new T.ShaderMaterial({uniforms:u,vertexShader:common+vs,fragmentShader:common+fs,
      transparent:!!order,depthWrite:!order,side:T.DoubleSide,
      blending:order>0?T.AdditiveBlending:T.NormalBlending});
    mat.forceSinglePass=true;
    const m=new kind(geom,mat);m.frustumCulled=false;m.renderOrder=order;
    parent.add(m);return m;
  }
  function geo(data){
    const g=new T.BufferGeometry();
    for(const [k,[values,count]] of Object.entries(data))
      g.setAttribute(k,new T.Float32BufferAttribute(values,count));
    return g;
  }
  mesh(new T.PlaneGeometry(3600,1700),`
    varying vec3 p;
    void main(){
      p=position+vec3(3910.,-800.,-475.);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,`
    varying vec3 p;
    void main(){
      if(atPlane(p).x<3450.||atPlane(p).x>4360.)discard;
      vec2 q=p.xy-vec2(3884.,-816.);
      float a=n(.0022*q+clock*.003),b=n(.005*q-vec2(clock*.004,0.));
      float x=(q.x-slant(.31)*q.y+18.*a)/(1.-clamp(q.y*.001,-.51,.55));
      float h=smoothstep(-536.,244.,q.y);
      float cut=n(vec2(.004*x,.015*clock));
      float fine=n(vec2(.019*x+a*.12,.009*clock));
      vec3 col=mix(vec3(.008,.021,.079),vec3(.022,.165,.208),h*(.49+.62*a));
      col+=vec3(.08,.014,.133)*b;
      float fan=exp(-abs(x+14.)*.00294)*h;
      vec3 key=deepRay(vec3(.038,.52,.74));
      col+=key*fan*(.07+1.12*cut*cut+.7*pow(fine,3.)+bell((x+133.)*.022)*.57);
      col+=vec3(.051,.2,.27)*bell(length(q*vec2(.00188,.003)))*(.2+a+b*.34);
      for(int i=0;i<3;i++){
        float j=float(i);
        float k=n(vec2(floor((q.x+j*46.)*.018)*.066,.15+j*.31));
        float arc=-387.-j*69.+180.*k+.38*abs(q.x)+b*52.;
        col=mix(col,vec3(.015,.071,.135)*(.3+k*.9)*(1.28-.33*j),1.-smoothstep(arc-6.,arc+4.,q.y));
      }
      gl_FragColor=vec4(col,1.);
    }`);
  const pos=[],ink=[],tags=[],lamps=[],embers=[];
  // Linear pigments. Type 1 steel, 2 glass, 4 silhouette, 5 growth, 6 polyp, 7 trim.
  const iron=[.135,.22,.24],dark=[.046,.069,.086],rust=[.43,.155,.081],
    ochre=[.78,.34,.094],ice=[.44,.63,.61],paint=[.33,.52,.48],coal=[.018,.034,.05];
  function tri(a,b,c,col,type=1,k=1){
    const r=rand();
    for(const p of [a,b,c]){
      pos.push(...p);ink.push(col[0]*k,col[1]*k,col[2]*k);tags.push(type,r);
    }
  }
  function quad(a,b,c,d,col,type,k){
    tri(a,b,c,col,type,k);tri(a,c,d,col,type,k);
  }
  function rod(a,b,r,c,type=1,w=r){
    const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);
    if(l<.001)return;
    const off=(p,s)=>[p[0]-s*dy/l,p[1]+s*dx/l,p[2]];
    quad(off(a,r),off(a,-r),off(b,-w),off(b,w),c,type);
    if(r>1.3&&type===1)quad(off(a,r),off(a,r*.61),off(b,w*.61),off(b,w),c,7,1.45);
  }
  function lamp(p,s,h=0){lamps.push(...p);embers.push(s,h,rand());}
  function cable(a,b,dip,r,c=dark,type=1){
    let prev=a;
    for(let j=1;j<=19;j++){
      const f=j/19,p=a.map((v,i)=>v+(b[i]-v)*f);
      p[1]-=4*f*(1-f)*dip;rod(prev,p,r,c,type);prev=p;
    }
  }
  function disk(p,r,col,type,ratio=1,steps=14){
    const at=a=>[p[0]+r*Math.cos(a)*ratio,p[1]+r*Math.sin(a),p[2]];
    for(let i=0;i<steps;i++)tri(p,at(tau*i/steps),at(tau*(i+1)/steps),col,type);
  }
  function frame(x0,y0,dir,slope,z0){
    const pt=(x,y,z=0)=>[x0+dir*(x-slope*y),y0+y+slope*x,z0+z];
    function rect(x,y,w,h,z,col,t=1){
      quad(pt(x,y,z),pt(x+w,y,z),pt(x+w,y+h,z),pt(x,y+h,z),col,t);
    }
    function bar(x,y,X,Y,r,z,col,t=1){rod(pt(x,y,z),pt(X,Y,z),r,col,t);}
    function mast(x,y,h,z,t=1){
      const c=t===1?iron:dark;
      bar(x,y,x,y+h,1.5,z,c,t);
      for(const f of [.67,.87]){
        const d=h*(1.09-f)*.57;
        rect(x-d,y+h*f,d*2,2,z+1,c,t);
        bar(x-d,y+h*f,x,y+h*f-9,.77,z,c,t);
        bar(x+d,y+h*f,x,y+h*f-9,.77,z,c,t);
      }
      for(const side of [-1,1]){
        cable(pt(x,y+h-4,z),pt(x+side*h*.67,y-1,z),12,t===4?1.1:.75,c,t);
        cable(pt(x,y+h*.74,z),pt(x+side*h*.38,y,z),6,t===4?1.:.61,c,t);
      }
    }
    return {pt,rect,bar,mast};
  }
  for(const [x,y,d,m,z] of [[3591,-873,1,.19,-305],[4009,-819,-1,-.29,-239],[3760,-1074,1,.25,-182]]){
    const {pt,rect,bar,mast}=frame(x,y,d,m,z),c=dark;
    quad(pt(-211,0),pt(185,0),pt(151,-479),pt(-176,-464),c,4);
    rect(-143,0,231,29,0,c,4);rect(-112,26,144,18,0,c,4);
    for(let j=0;j<2;j++)rect(-88+j*57,37,25,45,0,c,4);
    for(let j=-175;j<=160;j+=13)rect(j,0,1.4,11,0,c,4);
    bar(-175,9,173,9,.94,0,c,4);
    // Scattered light through gaps in the distant wheelhouse.
    for(let j=-126;j<70;j+=19)rect(j,10,9,10,1,[.025,.25,.34],8);
    mast(101,0,129,0,4);mast(-160,0,108,0,4);
    cable(pt(-160,104),pt(101,126),49,1.37,c,4);
  }
  for(const side of [-1,1]){
    const right=side>0,deck=Z.decks[right?2:0],slope=deck[3]*side;
    const len=deck[1]-deck[0],x0=right?deck[0]:deck[1],y0=deck[2]+(x0-deck[0])*deck[3];
    const {pt,rect,bar,mast}=frame(x0,y0,side,slope,-12);
    function port(x,y,z,r,lit){
      const p=pt(x,y,z);
      disk(p,r+1.6,dark,1);p[2]+=.4;disk(p,r+.78,ochre,7);
      p[2]+=.35;disk(p,r,lit?ice:coal,lit?2:1);
      if(lit)lamp([p[0],p[1],p[2]+.2],r*4.7);
    }
    // A broken bulkhead, staggered windows and structural ribs.
    quad(pt(-18,-2,-70),pt(243,-3,-70),pt(166,-146,-70),pt(-8,-147,-70),dark);
    for(let i=0;i<7;i++){
      const x=i*33-11;
      rect(x,-112,28,100,-63,iron);
      rect(x+3,-71,23,41,-62,coal);
      rect(x+4,-68,20,35,-61,i%3===2?coal:ice,i%3===2?1:2);
      if(i%3!==2)lamp(pt(x+13,-52,-60),37,1);
      bar(x+14,-68,x+14,-33,.91,-59,dark);
      rect(x,-57,24,1.8,-58,dark);
      rect(x+1,-120,1.9,120,-49,rust);
      bar(x,-29,x+10,-10,2,-48,paint);
      port(x+13,-90,-46,4.8,i%2===0);
    }
    for(const [x,to,y,m,h] of [deck,Z.decks[right?3:1]]){
      const far=[x,y,-56],end=[to,y+(to-x)*m,-56];
      const front=[x,y,0],back=[to,y+(to-x)*m,0];
      for(const offset of [0,-h]){
        const row=[front,back,end,far].map(p=>[p[0],p[1]+offset,p[2]]);
        quad(...row,offset?dark:paint,1);
      }
      quad(front,back,[to,back[1]-h,0],[x,y-h,0],iron,1);
      rod([x,y,.2],[to,back[1],.2],1.55,ice,7);
      rod([x,y-h+1,.3],[to,back[1]-h+1,.3],.94,rust);
      for(let i=0;i<to-x;i+=8)disk([x+i,y+m*i-5,.4],.89,ochre,7,1,6);
    }
    for(let i=0;i<7;i++){
      const a=20+i*23;
      bar(a,-10,a,-127,1.5,-21,iron);
      bar(a,-38,a+13,-12,1.5,-20,iron);
      bar(a,-94,a-21,-124,1.6,-20,rust);
      if(i%2)cable(pt(a,-14,-16),pt(a+36,-13,-16),10+rand()*27,.74);
    }
    for(let i=0;i<6;i++){
      const y=-i*22-9,e=[12,40,79,83,59,7][i]+rand()*18;
      const end=221-(i/5)**2*81,z=-5+rand()*4;
      quad(pt(e,y,z),pt(end,y,z),pt(end-3-i*4,y-23,z),pt(e+7,y-23,z),i===4?rust:iron);
      tri(pt(e,y,z),pt(e+8,y-23,z),pt(e-19+rand()*12,y-7,z+9),paint);
      if(i===0||i===4)
        for(let j=e+11;j<end-12;j+=16)port(j,y-11,z+.42,3.5,rand()>.47);
      bar(e,y,end,y,.86,z+.36,paint,7);
    }
    for(let i=0;i<9;i++){
      const x=rand()*46-20,y=-100-25*rand();
      bar(x,y,x+39,y+5*rand(),1.9,-11+12*rand(),i%2?iron:rust);
    }
    quad(pt(161,-10,0),pt(len+6,5,0),pt(201,-59,5),pt(161,-110,3),iron,1);
    bar(163,-104,len+5,4,1.53,7,paint,7);
    port(195,-16,7,6,false);
    for(let i=5;i<=len;i+=10){
      if(i>34&&i<73)continue;
      bar(i,0,i,11,.79,6,rust);
      for(const h of [6,11])bar(i-2,h,i+10,h,.62,6,ice,7);
    }
    mast(right?149:180,0,right?136:99,-21);
    rect(13,0,122,24,-14,paint);rect(17,23,105,16,-12,iron);
    rect(9,21,131,3,-8,rust);rect(12,38,116,2,-8,ice,7);
    for(let x=20;x<127;x+=13)port(x,12,-11,3.3,rand()>.69);
    for(let i=0;i<9;i++)rect(22+i*11,26,8,9,-10,i%5===0?ice:coal,i%5===0?2:1);
    if(right){
      rect(57,39,64,17,-14,paint);
      for(let i=0;i<6;i++)rect(60+10*i,44,8,9,-10,i===1||i===4?ice:coal,i===1||i===4?2:1);
      rect(51,56,77,4,-7,iron);rect(57,59,65,1.8,-5,ice,7);
      bar(94,60,94,80,1.5,-6,paint);bar(81,75,107,75,.91,-6,ice);
      lamp(pt(94,80,-6),11,2);
      for(let i=0;i<27;i++){
        const a=pt(195+i*2.38,-17-i*6.7,9+6*Math.sin(i*.13));
        disk(a,5,rust,7,i%2?.31:.67,9);
        if(!(i%2)){a[2]+=.12;disk(a,3,coal,1,.52,8);}
      }
    }else{
      for(const x of [36,96]){
        const h=x===36?55:67;
        rect(x,37,27,h,-20,rust);rect(x,37+h*.44,27,13,-19,paint);
        rect(x,37+h-14,27,15,-19,coal);rect(x-1,37+h,29,2,-18,ice,7);
        rect(x,37,4,h,-17,iron);rect(x+22,37,4,h,-17,dark);
        for(let i=42;i<37+h;i+=7)rect(x,i,5,.8,-14,paint,7);
      }
      cable(pt(9,32),pt(97,94),18,.65);cable(pt(110,94),pt(180,87),24,.78);
    }
    for(let i=0;i<10;i++){
      const x=6+rand()*102;
      cable(pt(x,-7,5),pt(x+18,-9,1),19+rand()*33,.46,iron);
    }
    // Splintered plate edges facing the breach. A loose stay hangs from each end.
    for(let j=0;j<15;j++){
      const y=-9-8*j,x=8+65*Math.sin(Math.PI*j/15)**2;
      const p=pt(x,y,6);
      const e=pt(x-18-rand()*15,y+rand()*11-4,17);
      tri(p,pt(x+5,y-9,4),e,j%3?dark:rust);
      rod(p,e,.74,paint,7,.15);
    }
    cable(pt(4,-2,3),pt(-9,-57,8),4,1.17,iron);
    cable(pt(12,-19,3),pt(-1,-77,13),7,.71,rust);
    for(let i=0;i<52;i++){
      const p=pt(rand()*181,i<30?-129:1,13+rand()*8);
      const hue=i%3===1?[.89,.14,.054]:[.036,.63,.48];
      function branch(a,l,r,v,k){
        const b=[a[0]+l*Math.sin(v),a[1]+l*Math.cos(v),a[2]+1];
        rod(a,b,r,hue,5,r*.71);
        if(k){
          branch(b,l*.69,r*.68,v-.21-rand()*.51,k-1);
          branch(b,l*.74,r*.63,v+.12+rand()*.41,k-1);
        }else if(rand()<.22)disk(b,.64,hue,6,1,5);
      }
      const h=3+10*rand()**4;
      branch(p,h,h*.13,rand()-.5,3);
    }
  }
  // A shallow field of loose plates and a partly buried propeller.
  for(let i=0;i<142;i++){
    const x=3490+802*rand(),y=6-Z.basinFloor(x),z=-30+rand()*55;
    const l=3+39*rand()**3;
    rod([x,y-l*.48,z],[x+l*(rand()-.5)*2,y+l*rand(),z],1+l*.12,i%3?iron:rust);
  }
  for(let i=0;i<4;i++){
    const a=tau*i/4+.29;
    const p=(r,d)=>[3610+r*Math.cos(a+d),-916+r*Math.sin(a+d),22];
    quad(p(6,-.4),p(35,-.14),p(40,.48),p(17,.67),ochre,1);
    tri(p(6,-.4),p(17,.67),p(6,.4),rust);
  }
  disk([3610,-916,24],10,ochre,1);disk([3610,-916,25],6,dark,1);
  mesh(geo({position:[pos,3],pigment:[ink,3],tag:[tags,2]}),`
    attribute vec3 pigment;
    attribute vec2 tag;
    varying vec3 p,tint;
    varying vec2 prop;
    void main(){
      p=position;tint=pigment;prop=tag;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,`
    varying vec3 p,tint;
    varying vec2 prop;
    void main(){
      float t=prop.x,k=prop.y;
      vec2 q=p.xy-vec2(3890.,-820.);
      float lamp=passLight(p.xy);
      vec2 to=p.xy-torch.xy;
      float beam=smoothstep(.78,.97,dot(normalize(to+vec2(.02)),torch.zw))*exp(-length(to)*.012);
      float blue=n(q*.006+.013*clock);
      float edge=pow(.5+.5*sin(.058*q.x+.27*q.y+.51*clock+blue*7.),5.);
      float hi=smoothstep(-129.,68.,q.y);
      vec3 col=tint;
      if(abs(t-4.)<.4){
        float fog=n(vec2(q.x*.009,q.y*.006-clock*.021));
        col=vec3(.016,.117,.204)*(.39+blue*.52+hi*.71+.64*storm.w);
        col+=vec3(.016,.121,.192)*fog*(.61+hi);
        col*=.44+.56*smoothstep(-183.,58.,q.y);
      }else if(t>7.5){
        col=tint*(.21+.7*blue+.28*storm.w);
      }else if(abs(t-2.)<.4){
        col=mix(vec3(.031,.59,.73),vec3(1.13,.38,.078),step(.52,fract(p.x*.003+.37)));
        col*=.32+hi*.43+blue*.62;
        col+=vec3(1.6,.61,.13)*lamp*.93;
      }else{
        vec2 cell=vec2(q.x,q.y+.23*q.x);
        float flakes=texture2D(noise,floor(q)/128.).g;
        float salt=n(vec2(q.x*.045,q.y*.012)+k*.014);
        float corrode=smoothstep(.47,.74,salt+.29*flakes-.12*hi);
        float shade=.2+.52*hi+.26*blue+.47*beam;
        if(t<1.5){
          vec2 plate=fract(cell/vec2(34.,19.));
          float seam=min(plate.x,plate.y);
          col=mix(col,vec3(.36,.093,.034),corrode*.89);
          col*=.62+.58*flakes+.21*k;
          col*=.54+.46*smoothstep(.01,.083,seam);
        }
        if(abs(t-5.)<.4)shade+=.19+.44*k;
        if(abs(t-6.)<.4)shade+=1.35;
        if(t>6.5)shade+=.25;
        col*=shade;
        col+=deepRay(vec3(.035,.275,.36))*hi*(.06+.36*edge+.27*salt);
        col+=vec3(.68,.34,.13)*beam*(.24+flakes*.21);
        col+=vec3(.95,.39,.073)*lamp*(.031+.21*flakes+step(5.5,t)*.62);
        col+=vec3(.035,.209,.27)*bell(length((p.xy-vec2(3770.,-847.))*vec2(.014,.024)));
        float spill=bell(length(p-source)*.011);
        if(life&&bio)col+=vec3(.92,.18,.04)*spill*(.13+.31*awake);
        col=mix(col,vec3(.016,.119,.176)*(.43+hi*.72),smoothstep(42.,191.,-p.z)*.64);
      }
      gl_FragColor=vec4(col,1.);
    }`);
  mesh(geo({position:[lamps,3],key:[embers,3]}),`
    attribute vec3 key;
    varying vec3 color;
    void main(){
      float f=passLight(position.xy);
      gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      gl_PointSize=clamp(key.x*pixels*250./gl_Position.w*(1.26+.6*f),2.,89.);
      color=mix(vec3(.033,.61,.74),vec3(1.5,.48,.097),step(.52,fract(position.x*.003+.37)))*
            (.18+.17*key.z)+vec3(1.26,.45,.11)*f;
    }`,`
    varying vec3 color;
    void main(){
      vec2 d=gl_PointCoord-.5;
      gl_FragColor=vec4(color,.51*exp(-dot(d,d)*23.));
    }`,4,T.Points);
  // Broken windows cast separate light cones through the open cabin.
  const shafts=[],keys=[];
  for(const [x,y,l,w,z,k] of [[3677,-788,114,20,-22,0],[3747,-805,92,17,-12,0],
    [3977,-800,103,20,-12,1],[4042,-769,110,13,-18,0],
    [3857,-614,342,56,-115,0],[3941,-625,347,45,-109,0]]){
    for(const [a,b] of [[-1,0],[1,0],[1,1],[-1,0],[1,1],[-1,1]]){
      shafts.push(x+a*w*(.37+b)-.35*b*l,y-l*b,z);
      keys.push(a,b,k);
    }
  }
  mesh(geo({position:[shafts,3],key:[keys,3]}),`
    attribute vec3 key;
    varying vec3 uvw,p;
    void main(){
      p=position;uvw=key;
      p.x+=key.y*12.*sin(clock*.32+p.z*.13);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,`
    varying vec3 uvw,p;
    void main(){
      float a=n(vec2(uvw.x*.38+clock*.012,p.y*.0017));
      float k=bell(uvw.x*1.76)*(1.-smoothstep(.34,1.,uvw.y))*
              smoothstep(.0,.07,uvw.y)*(.1+1.44*a*a);
      vec3 col=mix(deepRay(vec3(.09,.91,1.17)),vec3(1.,.61,.2),uvw.z);
      gl_FragColor=vec4(col+passLight(p.xy)*vec3(1.3,.39,.09),k*(p.z< -70.?.21:.49));
    }`,2);
  return wreckLife(T,S,Z,root,u,mesh,geo,rand);
}
