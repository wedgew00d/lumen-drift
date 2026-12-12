// Lantern octopus. Generate arm cross sections once and carry radial
// normals along each spine. Eight different paths avoid a flat radial fan.
function wreckLife(T,S,Z,root,u,mesh,geo,rand){
  const vertices=[],normals=[],mark=[],idx=[],tau=Math.PI*2;
  function skin(rows,sides,emit){
    const off=vertices.length/3;
    for(let j=0;j<=rows;j++)for(let i=0;i<=sides;i++){
      emit(j/rows,i/sides*tau);
      const a=off+j*(sides+1)+i,b=a+sides+1;
      if(i<sides&&j<rows)idx.push(a,b,a+1,a+1,b,b+1);
    }
  }
  function lobe(x,y,z,w,h,d,type,tilt=0){
    const co=Math.cos(tilt),si=Math.sin(tilt);
    skin(type===0?23:14,type===0?36:24,(s,a)=>{
      const b=Math.PI*(s-.5),vx=Math.cos(a)*Math.cos(b),vy=Math.sin(b),vz=Math.sin(a)*Math.cos(b);
      const width=type===0?1+.13*vy:1;
      vertices.push(x+w*width*vx*co-h*vy*si,y+h*vy*co+w*width*vx*si,z+vz*d);
      normals.push(vx*co/w-vy*si/h,vy*co/h+vx*si/w,vz/d);
      mark.push(type,vx,vy,vz);
    });
  }
  lobe(3,19,-5,23,27,20,0,-.18);
  lobe(-1,.6,0,22,16,19,1);
  for(const side of [-1,1]){
    lobe(side*21+4,25,-6,6,11,5,1,-side*.79);
    lobe(side*14-2,3,10,8.7,8.1,9.1,1);
    lobe(side*14-2.8,3,15,6.2,5.9,6.6,2);
  }
  const arms=[
    [[-9,-4,0],[-24,-9,-7],[-43,4,-7],[-65,4,-6],[-77,16,-6],[-71,26,-5],[-65,20,-4],[-70,19,-4]],
    [[-9,-6,-3],[-22,-18,-9],[-46,-26,-13],[-55,-36,-20],[-64,-37,-18],[-68,-31,-16],[-64,-28,-15]],
    [[9,-6,-3],[21,-16,-15],[46,-15,-16],[52,-28,-16],[58,-35,-15],[68,-31,-11],[66,-25,-9]],
    [[11,-4,1],[25,-8,0],[35,3,-2],[48,12,-3],[60,9,-4],[72,17,-4],[69,25,-3],[61,22,-2],[65,19,0]],
    [[-14,-6,6],[-27,-19,6],[-36,-15,4],[-51,-9,6],[-66,-13,6],[-72,-23,9],[-84,-21,9],[-81,-14,8]],
    [[12,-6,7],[29,-18,10],[47,-8,6],[67,-14,7],[78,-6,7],[76,0,7],[71,-2,6]],
    [[-7,-7,9],[-16,-19,14],[-15,-34,9],[-29,-45,8],[-41,-41,7],[-38,-34,8],[-34,-37,9]],
    [[4,-7,11],[7,-18,14],[23,-28,11],[26,-43,9],[39,-49,7],[46,-41,6],[41,-36,7],[37,-39,8]]
  ];
  arms.forEach((path,i)=>{
    const curve=new T.CatmullRomCurve3(path.map(v=>new T.Vector3(...v)));
    const p=new T.Vector3(),v=new T.Vector3(),n=new T.Vector3(),f=new T.Vector3();
    const sign=path[0][0]<0?-1:1;
    skin(54,12,(s,a)=>{
      if(a===0){
        curve.getPointAt(s,p);curve.getTangentAt(s,v);
        f.set(v.y*sign,-v.x*sign,0).normalize();
        n.crossVectors(f,v).normalize().multiplyScalar(sign);
      }
      const normal=f.clone().multiplyScalar(Math.cos(a)).addScaledVector(n,Math.sin(a));
      const radius=(.3+7.28*(1-s)**1.56)*(i<4?.83:1);
      vertices.push(p.x+normal.x*radius,p.y+normal.y*radius,p.z+normal.z*radius);
      normals.push(...normal.toArray());
      mark.push(3,s,a,i);
    });
  });
  const g=geo({position:[vertices,3],normal:[normals,3],tag:[mark,4]});
  g.setIndex(idx);
  const animal=mesh(g,`
    attribute vec4 tag;
    varying vec4 part;
    varying vec3 N,local,eye;
    void main(){
      vec3 p=position;
      float breathe=sin(2.39*clock);
      if(tag.x>2.5){
        float s=tag.y,i=tag.w;
        float delay=5.5*s-.29*i;
        float flutter=sin(1.69*clock-delay);
        float fold=sin(2.1*clock-7.4*s+i);
        float whip=bell((age-.42-s*.76)*3.96);
        p.x+=s*(flutter*6.8+2.*sin(clock*.95+i)+whip*fold*12.);
        p.y+=s*(fold*6.2+sin(2.23*clock-4.*s)*5.3+whip*16.);
        p.z+=s*(flutter*7.+awake*4.);
        p.x*=1.+.09*awake;
      }else if(tag.x<.5){
        p.y+=tag.z*(2.1*breathe+2.8*awake);
        p.x*=1.-.057*breathe+.1*awake;
      }else if(tag.x<1.5&&p.y>12.){
        p.y+=smoothstep(12.,32.,p.y)*sin(3.23*clock)*4.;
      }
      part=tag;N=normal;local=position;
      vec3 wp=(modelMatrix*vec4(p,1.)).xyz;
      eye=cam-wp;
      gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
    }`,`
    varying vec4 part;
    varying vec3 N,local,eye;
    void main(){
      vec3 d=normalize(N),v=normalize(eye);
      float rim=pow(1.-clamp(dot(d,v),0.,1.),2.);
      float key=max(0.,dot(d,normalize(vec3(-.55,.86,.4))));
      vec3 h=normalize(v+vec3(-.46,.87,.24));
      float spec=pow(max(dot(h,d),0.),27.);
      vec2 p=local.xy;
      float salt=n((p+.42*local.z)*.063);
      float veins=n(vec2(.11*p.x+.078*salt,.019*p.y)+.037*local.z);
      float arm=step(2.5,part.x);
      float run=arm>.5?bell((age-.35-part.y*1.31)*5.):bell((age-.24+.005*local.y)*4.);
      vec3 base=mix(vec3(.084,.005,.081),vec3(1.12,.092,.035),.095+.55*salt+.24*veins);
      vec3 c=base*(.22+key*.87+.11*d.z);
      c+=vec3(.91,.139,.034)*max(0.,d.z)*(.13+salt*.37);
      float heat=pow(.5+.5*cos(clock*2.2-p.y*.15),3.);
      if(arm>.5){
        float s=part.y,i=part.w;
        float angle=part.z+.67*sin(s*8.+i+clock*.48);
        float side=cos(angle-.47);
        float lip=smoothstep(.34,.75,side);
        c=mix(c,vec3(.96,.339,.19)*(.41+.56*key),lip*.86);
        float holes=length(vec2((fract(s*13.+s*s*6.+step(0.,sin(angle-.47))*.46)-.5)*2.25,
              (abs(sin(angle-.47))-.34)*3.45));
        float cups=lip*bell((holes-.44)*4.)*(1.-smoothstep(.68,.95,s));
        c+=vec3(1.42,.74,.39)*cups*(.57+run*1.7);
        c+=vec3(.4,.108,.19)*smoothstep(.72,1.,s);
        c+=vec3(1.19,.27,.035)*run*(.11+lip*.76);
      }else{
        float stripes=pow(.5+.5*sin(atan(local.x-3.,local.z+5.)*12.+salt+local.y*.11),5.);
        if(part.x<.5){
          float core=bell(length((p-vec2(4.,22.))*vec2(.056,.044)));
          c+=vec3(1.17,.29,.044)*core*(.37+heat*.38+awake*.58);
          c+=vec3(1.31,.44,.072)*stripes*(.23+.27*heat+.36*awake);
        }
        vec2 uv=vec2(p.x*.24,p.y*.23)+vec2(salt*.74,veins*.69);
        float j=n(floor(uv)*.457);
        float pearl=bell(length(fract(uv)-.5)*6.)*smoothstep(.35,.8,j);
        c+=vec3(1.05,.84,.41)*pearl*(.9+2.4*heat+run);
      }
      c+=mix(vec3(.55,.085,.64),vec3(.39,1.38,1.93),key)*rim*(.46+.74*key+storm.w);
      c+=vec3(1.4,1.,.62)*spec*(.37+.74*veins);
      c+=vec3(1.4,.39,.06)*run*(.18+.41*rim);
      c*=.73+.25*smoothstep(-.42,.38,d.y);
      if(part.x>1.5&&part.x<2.5){
        vec2 q=part.yz+vec2(.105,0.);
        float r=length(q);
        c=mix(vec3(1.79,.76,.105)*(.74+.24*cos(37.*atan(q.y,q.x))),vec3(.058,.012,.036),smoothstep(.72,.91,r));
        float pupil=length(vec2(q.x*1.18,(q.y+.066*cos(6.*q.x))*3.38));
        c=mix(vec3(.008,.005,.033),c,smoothstep(.78,.93,pupil));
        c+=vec3(2.31,2.47,2.22)*bell(length(q-vec2(-.27,.3))*5.7);
        c+=vec3(.18,.37,.54)*rim;
      }
      gl_FragColor=vec4(c,1.);
    }`);
  const dust=wreckSediment(T,Z,u,geo,mesh,rand),origin=new T.Vector2();
  const center=animal.position,target=new T.Vector2(),jets={a:new T.Vector4(),b:new T.Vector4()};
  const times=[0,.65,1.27],tones=[146.83,220,329.63];
  let arrival=Infinity,born=0,notes=0,jet=null,last=-10;
  const lift=t=>Math.exp(-(((t-arrival-1.29)*1.33)**2));
  function pose(t){
    const a=lift(t),s=t-born;
    center.set(3888+9*Math.sin(s*.52)-10*a,-849+4*Math.sin(s*1.27)+28*a,-34+5*Math.sin(.69*s));
    animal.rotation.z=.091*Math.sin(s*1.04)+.15*a;
    animal.rotation.y=-.22+.14*Math.sin(s*.88);
    return center;
  }
  function focus(t){
    const p=pose(t);return target.set(p.x,p.y-2);
  }
  function reset(t){dust.reset();arrival=Infinity;last=-10;notes=0;born=t;}
  function pulse(t,x,y){
    if(t-last<2.9)return;
    const p=pose(t),dt=Math.hypot(x-p.x,y-p.y)/125;
    if(dt>1.96)return;
    origin.set(x,y);last=t;arrival=t+dt;notes=0;
  }
  function tick(t,p,active,audio){
    if(!active){
      if(last>0||dust.height>0)dust.reset();
      arrival=Infinity;last=-10;return;
    }
    dust.tick(t,p,t-arrival,origin,last);
    if(notes<3&&t-arrival>=times[notes]){
      audio?.event({t:'wreck',hz:tones[notes++]});
    }
  }
  function update(t,w,on,bio,p,lamp,zoom){
    const cam=u.cam.value;
    root.visible=cam.x+w/2>3390&&cam.x-w/2<4360&&cam.y< -382;
    jet=null;
    if(!root.visible)return null;
    const a=on?lift(t):0;
    animal.visible=on;
    u.pixels.value=zoom;
    u.life.value=on;u.bio.value=bio;
    u.age.value=on&&Number.isFinite(arrival)?t-arrival:-10;
    u.awake.value=a;u.source.value.copy(pose(t));
    u.torch.value.set(p.x,p.y,p.face*Math.cos(p.aim)*lamp,Math.sin(p.aim)*lamp);
    if(cam.x>3420&&bio){
      const l=S.fanLight.l;
      l.position.set(center.x,center.y,4);l.color.setRGB(1,.26,.076);
      l.intensity=on?1.1+a*2.3:0;
      const b=S.spurLight.l;
      b.position.set(3762,-823,16);b.color.setRGB(.25,.83,1);b.intensity=1.52;
    }
    if(a>.02){
      for(const [key,d] of [['a',-1],['b',1]])
        jets[key].set(center.x+12*d,center.y-20,55*d*a,-180*a);
      jet=jets;
    }
    return on?center:null;
  }
  function flow(v){u.moving.value=!!v;u.tide.value=v;}
  return {root,animal,dust,focus,tick,reset,update,flow,pulse,get jet(){return jet;},
    get age(){return u.age.value;},get awake(){return u.awake.value;}};
}
// Settled silt is anchored to each deck and to the bottom. Keep one
// damped height per patch, not one simulation per grain. Movement, the
// incident pulse and the animal's jet are separate sources of turbulence.
function wreckSediment(T,Z,u,geo,mesh,rand){
  const patches=[],p=[],seed=[];
  function bed(x,y){
    const start=p.length/3;
    for(let i=0;i<14;i++){
      p.push(x+rand()*8-4,y+rand()*2,-1-rand()*13);
      seed.push(rand(),rand(),rand());
    }
    patches.push({x,y,start,v:0,h:0});
  }
  for(const [x,to,y,m] of Z.decks)
    for(let i=x+4;i<to;i+=7)bed(i,y+(i-x)*m);
  for(let x=3495;x<4300;x+=7)bed(x,1-Z.basinFloor(x));
  const settled=p.length/3;
  // A few slow particles above the decks make each window shaft legible.
  for(let i=0;i<635;i++){
    p.push(3470+rand()*843,-990+rand()*375,-12-133*rand());
    seed.push(rand(),rand(),rand());
  }
  const airborne=new Float32Array(p.length/3);
  airborne.fill(1,settled);
  const g=geo({position:[p,3],seed:[seed,3],airborne:[airborne,1],lift:[new Float32Array(p.length/3),1]});
  const attr=g.attributes.lift;
  attr.setUsage(T.DynamicDrawUsage);
  mesh(g,Z.fieldUV+`
    attribute vec3 seed;
    attribute float lift,airborne;
    uniform sampler2D tide;
    uniform bool moving;
    varying vec3 color;
    varying float power;
    void main(){
      vec3 p=position;
      float fog=airborne;
      float phase=clock*(.48+.53*seed.x)+seed.y*37.;
      float k=lift;
      vec2 uv=swimUV(atPlane(p));
      vec2 drift=vec2(0.);
      if(moving&&max(abs(uv.x-.5),abs(uv.y-.5))<.5){
        drift=clamp(texture2D(tide,uv).xy,vec2(-23.),vec2(23.));
        k+=min(1.,length(drift)*.046);
      }
      p.y+=fog*11.*sin(phase)+k*(5.+seed.x*43.+4.*sin(phase*2.));
      p.x+=(k*17.+fog*5.)*cos(phase)+k*drift.x*.42;
      float ring=passLight(p.xy);
      float blink=pow(.5+.5*sin(phase*3.15),5.);
      color=mix(vec3(.52,.38,.21),vec3(.24,.67,.78),fog)+ring*vec3(1.07,.57,.11);
      float haze=step(.83,seed.z)*(1.-fog);
      power=mix(.12+.56*blink+.33*ring,.035,haze)*(fog+min(k*2.,1.));
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      gl_PointSize=clamp(pixels*(1.+1.9*seed.z+24.*haze)*250./gl_Position.w,1.,58.);
    }`,`
    varying vec3 color;
    varying float power;
    void main(){
      vec2 q=gl_PointCoord-.5;
      gl_FragColor=vec4(color,power*exp(-dot(q,q)*13.));
    }`,3,T.Points);
  let high=0;
  function reset(){
    for(const a of patches)a.h=a.v=0;
    attr.array.fill(0);attr.needsUpdate=true;high=0;
  }
  function tick(t,diver,age,origin,last){
    high=0;
    for(const a of patches){
      const dx=diver.x-a.x,dy=diver.y-a.y;
      const fin=diver.spd*.00165*Math.max(0,1-(dx*dx+dy*dy)/2304);
      const wave=Math.abs((t-last)*125-Math.hypot(a.x-origin.x,a.y-origin.y));
      const wake=age>0&&age<2.8?Math.exp(-(((a.x-3892)/86)**2+((age-1.28)/.51)**2)):0;
      a.v=a.v*.88+fin+.0038*Math.max(0,1-wave/25)+.0017*wake;
      a.h=Math.min(1,a.h*.98+a.v);
      high=Math.max(high,a.h);
      attr.array.fill(a.h,a.start,a.start+14);
    }
    attr.needsUpdate=true;
  }
  return {tick,reset,get height(){return high;}};
}
