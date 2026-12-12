// Moonbow nautilus. Ribs are swept around the same logarithmic spiral used
// for the shell's travelling signal. Local +Z faces the camera.
function createNautilus(T,S,Z,root,pod,u,mesh){
  const pi=Math.PI,tau=pi*2,rand=Z.mulberry(123476);
  const points=[],tags=[],faces=[];
  function grid(rows,cols,fn){
    const start=points.length/3;
    for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
      const [p,k]=fn(i/rows,j/cols);
      points.push(...p);tags.push(...k);
      const a=start+i*(cols+1)+j,b=a+cols+1;
      if(i<rows&&j<cols)faces.push(a,b,a+1,b,b+1,a+1);
    }
  }
  const spiral=(t,b)=>{
    const r=65*Math.exp(-.2*t),a=t-2.03;
    const fluting=.007*Math.cos(64*t-.9*Math.cos(b));
    const h=r*(1+(.598+fluting)*Math.cos(b));
    return [8+h*Math.cos(a),18+h*Math.sin(a),r*.548*Math.sin(b)];
  };
  grid(360,44,(f,g)=>{
    const t=f*20,b=tau*g;
    return [spiral(t,b),[0,t,Math.cos(b),Math.sin(b)]];
  });
  function oval(id,x,y,z,rx,ry,rz,angle=0,steps=26){
    grid(steps,16,(f,g)=>{
      const a=tau*f,b=pi*(g-.5),dx=rx*Math.cos(a)*Math.cos(b),dy=ry*Math.sin(b);
      return [[x+dx*Math.cos(angle)-dy*Math.sin(angle),
        y+dy*Math.cos(angle)+dx*Math.sin(angle),z+rz*Math.sin(a)*Math.cos(b)],
        [id,dx/rx,dy/ry,Math.sin(a)*Math.cos(b)]];
    });
  }
  // The lip, soft mantle, striped hood, cheek and pinhole eye have separate
  // volumes. Bring the iris forward enough to remain clear as the pod yaws.
  oval(1,-26,-38,0,15,39,35,-.46);
  oval(2,-46,-32,0,32,26,25,-.25);
  oval(3,-48,-14,0,35,14,25,.21);
  oval(2,-64,-29,0,20,14,16,.23);
  for(const side of [-1,1]){
    oval(4,-47,-30,side*22,12,11,5,.24);
    oval(5,-48,-30,side*26,9,8,4,.24);
    oval(6,-49,-30,side*29,5,6,2,.24);
    oval(7,-51,-27,side*31,1.86,1.59,1,0,12);
    oval(3,-40,-54,side*10,24,6,8,-.29);
  }
  // A bundle of tapering curved tubes. The long feelers bend more slowly
  // and sample the player-driven velocity field along their length.
  for(let i=0;i<20;i++){
    const a=tau*i/20,side=Math.sin(a),dz=Math.cos(a);
    const long=i===5||i===13;
    const length=long?112:35+rand()*40;
    const phase=rand()*tau;
    const lean=.59*side+.14*rand()-.16;
    const bend=long?-.85*side:rand()*1.32-.71;
    const w=long?2.35:1.56+rand()*1.76;
    grid(34,6,(s,v)=>{
      const phi=lean+bend*s*s;
      const b=tau*v,r=w*(1-.801*s)+.5*Math.pow(s,20);
      const x=-65-length*s*(1-.32*phi*phi)+r*Math.sin(b)*Math.sin(phi);
      const y=-30+side*10+length*s*(lean+.44*bend*s*s)+r*Math.sin(b)*Math.cos(phi);
      return [[x,y,dz*(13+16*s)+r*Math.cos(b)],[8,s,phase,dz]];
    });
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('tag',new T.Float32BufferAttribute(tags,4));
  g.setIndex(faces);g.computeVertexNormals();
  mesh(pod,g,Z.fieldUV+`
    attribute vec4 tag;
    varying vec4 k;
    varying vec3 wp,nm;
    uniform sampler2D tide;
    uniform bool moving;
    void main(){
      k=tag;
      vec3 p=position;
      if(k.x>7.5){
        float s=k.y;
        float a=clock*1.86+k.z-6.1*s;
        p.y+=s*(11.*sin(a)+7.*sin(clock*.97+k.z)+beat*16.*k.w);
        p.x+=s*(4.7*cos(a)+beat*7.);
        p.z+=s*7.3*cos(a*.68);
      }else if(k.x>1.5 && k.x<3.5)p.y+=k.z*(.87*sin(clock*2.01)+1.8*beat);
      wp=(modelMatrix*vec4(p,1.)).xyz;
      if(k.x>7.5&&moving){
        vec2 uv=swimUV(mix(cam.xy,wp.xy,250./(250.-wp.z)));
        if(max(abs(uv.x-.5),abs(uv.y-.5))<.5)
          wp.xy+=clamp(texture2D(tide,uv).xy*.29,vec2(-11.),vec2(11.))*k.y;
      }
      nm=mat3(modelMatrix)*normal;
      gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
    }`,`
    varying vec4 k;
    varying vec3 wp,nm;
    void main(){
      vec3 N=normalize(nm),V=normalize(cam-wp);
      if(dot(N,V)<0.)N=-N;
      vec3 L=normalize(vec3(-.43,.77,.5)),H=normalize(V+L);
      float light=max(dot(N,L),0.);
      float nv=max(dot(N,V),0.);
      float rim=pow(1.-nv,2.);
      float shine=pow(max(dot(H,N),0.),47.);
      vec3 col;
      if(k.x<.5){
        float t=k.y;
        float layer=exp(-.2*t);
        float stripe=t*15.5-1.92*k.z+.28*sin(t*5.)+.24*sin(5.*k.z);
        float rib=pow(.5+.5*cos(3.*stripe),5.);
        float seal=smoothstep(.63,.94,cos(stripe));
        float ink=smoothstep(.46,.81,cos(stripe+.77))*(.36+.64*smoothstep(-.83,.5,k.z));
        float p=n(vec2(t*.72,k.z*.94));
        float shineBand=sin(10.*nv-3.2*k.z+t*3.+p*.54+.56*sin(clock*.73));
        vec3 nacre=mix(vec3(.15,.52,.57),vec3(.81,.52,.77),shineBand*.5+.5);
        nacre=mix(nacre,vec3(1.,.774,.488),smoothstep(-.2,.93,k.z)*.71);
        vec3 interior=mix(vec3(.011,.012,.09),vec3(.033,.205,.38),.33+.67*light);
        col=mix(interior,nacre,smoothstep(-.85,.17,k.z)*.88+.11);
        col=mix(col,vec3(.283,.045,.086),ink*.92);
        col*=vec3(.28,.25,.49)+light*vec3(.94,1.08,.88);
        col*=.74+.22*p+.17*rib;
        col+=vec3(.19,.75,.82)*rim*(.26+light)+vec3(.64,.93,.88)*shine;
        float ridge=bell((k.z+.52)*12.);
        float gold=bell((k.z-.56)*17.);
        float path=1.-exp(-.225*t);
        float signal=bell((age-.08-path*.98)*8.);
        float fade=smoothstep(-.07,.08,age);
        vec3 phosphor=mix(vec3(.049,.82,.89),vec3(.41,.26,1.),.5+.5*sin(1.68*t-clock));
        col+=phosphor*(ridge*.95+.19*seal*(1.-ink)+.42*rim);
        col+=vec3(1.41,.62,.15)*(gold*.46+seal*.35*ridge+bell(t*22.));
        col+=signal*fade*.78*(vec3(1.07,.54,.114)*(.43+seal+ridge)+phosphor*(1.16*gold+.56));
        col+=vec3(.09,.16,.35)*(1.-layer)*nv;
      }else if(k.x<3.5){
        float p=n(k.yz*1.35);
        float pearl=smoothstep(.69,.80,p);
        vec3 soft=mix(vec3(.21,.064,.23),vec3(.92,.309,.155),.5+.5*k.z);
        if(k.x>2.5)soft=mix(vec3(.79,.273,.087),vec3(.96,.714,.51),p);
        if(k.x<1.5)soft=mix(vec3(.084,.036,.14),vec3(1.,.53,.27),.5+.5*cos(k.z*29.));
        col=soft*(.43+light*.94)+vec3(.135,.44,.55)*rim+vec3(.38,.189,.062)*shine;
        col+=vec3(.91,.44,.094)*pearl*.66+beat*vec3(.43,.14,.09);
      }else if(k.x<4.5)col=vec3(.065,.019,.057)+.59*rim*vec3(1.,.32,.067);
      else if(k.x<5.5)col=vec3(1.25,.56,.09)*(.57+beat+.28*sin(22.*atan(k.z,k.y)))+vec3(.33,.75,.69)*rim;
      else if(k.x<6.5)col=vec3(.001,.006,.047)+shine*.17;
      else if(k.x<7.5)col=vec3(2.,1.97,1.57);
      else{
        col=mix(vec3(.83,.22,.09),vec3(.57,.18,.67),k.y)*(.36+.64*light+.37*rim);
        col+=vec3(.086,.83,.75)*pow(k.y,4.)*(.54+.44*cos(k.z-clock*2.)+beat);
        col*=.75+.31*k.w;
        col+=vec3(1.,.49,.07)*(.14+beat)*pow(.5+.5*cos(k.y*44.-clock*2.),6.);
      }
      gl_FragColor=vec4(col,1.);
    }`);
  const gems=[],colors=[];
  for(let i=0;i<111;i++){
    const a=.065+i*.082;
    gems.push(...spiral(a,2.03));
    colors.push(a,rand(),1);
  }
  for(let i=0;i<182;i++){
    const a=rand()*5.91;
    gems.push(...spiral(a,1.42+rand()*.42));
    colors.push(a,rand(),0);
  }
  const studs=new T.BufferGeometry();
  studs.setAttribute('position',new T.Float32BufferAttribute(gems,3));
  studs.setAttribute('hue',new T.Float32BufferAttribute(colors,3));
  mesh(pod,studs,`
    attribute vec3 hue;varying vec3 tint;
    void main(){
      float x=hue.x;
      float s=bell((age-.08-(1.-exp(-.225*x))*.98)*8.);
      float b=.41+.59*pow(.5+.5*cos(x*3.-clock*2.+hue.y),2.);
      tint=mix(vec3(.96,.46,.064),vec3(.04,.52,.97),hue.z)*b+vec3(1.55,1.05,.43)*s;
      vec4 q=modelViewMatrix*vec4(position,1.);
      q.z+=1.21;
      gl_Position=projectionMatrix*q;
      gl_PointSize=1.+(2.5*hue.z+2.3*s)*exp(-.16*x);
    }`,`varying vec3 tint;
    void main(){
      vec2 d=gl_PointCoord-.5;
      gl_FragColor=vec4(tint,1.-smoothstep(.024,.31,dot(d,d)));
    }`,5,T.Points);
  const jets={a:new T.Vector4(),b:new T.Vector4()},answer=new T.Vector3();
  const at=new T.Vector3(),framing=new T.Vector2(),nozzle=new T.Vector3();
  let born=0,arrival=Infinity,last=-10,note=0;
  // The siphon ejects water forward, followed by a slower backwards glide.
  const after=t=>Math.max(0,t-arrival);
  const burst=t=>t<arrival?0:Math.exp(-(((after(t)-.83)/.24)**2));
  function pose(t){
    const h=t-born,a=after(t);
    const surge=22*Math.exp(-Math.max(0,a-1)*.67)*Math.min(1,Math.max(0,a-.53)*1.8);
    pod.position.set(3083+47*Math.sin(h*.219-.66)+surge,
      -801+10*Math.sin(h*.58)+7*Math.cos(h*.31)+surge*.34,-58+14*Math.sin(h*.427));
    pod.rotation.set(.086*Math.cos(h*.31),.29*Math.sin(h*.386+.5),.09*Math.sin(h*.694)-.083*burst(t));
    pod.updateMatrixWorld(true);
  }
  function focus(t){
    pose(t);
    return framing.set(pod.position.x-34,pod.position.y-9);
  }
  function projectedEye(t,camera){
    pose(t);
    at.set(-49,-30,29).applyMatrix4(pod.matrixWorld);
    const k=250/(250-at.z);
    return at.set(camera.x+(at.x-camera.x)*k,camera.y+(at.y-camera.y)*k,at.z);
  }
  function pulse(t,x,y,camera){
    if(t-last<1.35 || (Number.isFinite(arrival)&&t<arrival+1.08))return;
    let dt=0;
    for(let i=0;i<5;i++){
      projectedEye(t+dt,camera);
      dt=Math.hypot(x-at.x,y-at.y)/125;
    }
    pose(t);
    if(dt>1.76)return;
    u.source.value.set(at.x,at.y);
    last=t;arrival=t+dt;note=0;
  }
  const times=[.02,.48,.96,1.62,2.08],pitches=[220,329.63,493.88,659.25,987.77];
  function tick(t,active,audio){
    if(!active){arrival=Infinity;return;}
    if(note<times.length&&t-arrival>=times[note]){
      audio?.event({t:'prism',hz:pitches[note++]});
    }
  }
  function reset(t){
    arrival=Infinity;last=-10;note=0;born=t;
  }
  function update(t,w,enabled,light){
    const camera=S.SU.uCam.value;
    root.visible=camera.x+w*.5>2500&&camera.x-w*.5<3480&&camera.y< -411;
    if(!root.visible)return null;
    pod.visible=enabled&&camera.x+w*.5>2800;
    pose(t);
    const age=u.age.value=enabled&&Number.isFinite(arrival)?t-arrival:-20;
    const beat=u.beat.value=enabled?burst(t):0;
    const core=u.worldEye.value.set(-49,-30,29).applyMatrix4(pod.matrixWorld);
    answer.set(u.source.value.x,u.source.value.y,age-1.08);
    if(camera.x>2560&&light){
      const fade=Math.min(1,(camera.x-2560)/169);
      const a=S.spurLight.l,b=S.fanLight.l;
      a.position.set(2898,-824,16);a.color.setRGB(.17,.88,.88);
      a.intensity=fade*(1.34+.9*beat);
      b.position.set(core.x,core.y,-8);b.color.setRGB(1,.44,.24);
      b.intensity=enabled?fade*(.76+2.45*beat):0;
    }
    if(!enabled||camera.x+w*.5<2830)return null;
    nozzle.set(-62,-56,12).applyMatrix4(pod.matrixWorld);
    const k=250/(250-nozzle.z);
    const x=camera.x+(nozzle.x-camera.x)*k,y=camera.y+(nozzle.y-camera.y)*k;
    const push=9+25*Math.pow(.5+.5*Math.sin((t-born)*2.01),5)+275*beat;
    jets.a.set(x,y,-push,-.45*push);
    jets.b.set(x+2,y-7,-.47*push,-.46*push);
    return jets;
  }
  function flow(v){u.tide.value=v;u.moving.value=!!v;}
  return {pod,root,answer,focus,pulse,reset,tick,flow,update,jets,get age(){return u.age.value;},
    get arrival(){return arrival;},get beat(){return u.beat.value;}};
}
