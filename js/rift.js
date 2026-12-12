// Solve once at emission so the return wave stays at the contact point even as the ray moves.
function mantaAt(t){
  return {x:222+29*Math.sin(t*.29-1.25),y:-313+7*Math.sin(.62*t),z:-166+28*Math.sin(t*.37)};
}
function riftContact(x,y,t){
  let dt=0;
  for(let i=0;i<5;i++){
    const target=mantaAt(t+dt);
    dt=Math.hypot(x-target.x,y-target.y)/125;
  }
  return dt<1.72?{...mantaAt(t+dt),at:t+dt,sounded:false}:null;
}

// 薄明層。手前の岩の当たり判定を保ったまま、奥に外海を開く。
function createRift(T,S){
  const root=new T.Group(),ray=new T.Group(),rnd=DiveSim.mulberry(928);
  S.scene.add(root);root.add(ray);
  const u={storm:S.SU.storm,seaLife:S.SU.seaLife,seaRay:S.SU.seaRay,clock:{value:0},reply:{value:-10},noiseMap:S.SU.tNoise};
  function mesh(parent,geometry,vertexShader,fragmentShader){
    const obj=new T.Mesh(geometry,new T.ShaderMaterial({
      uniforms:u,side:T.DoubleSide,vertexShader,fragmentShader
    }));
    obj.frustumCulled=false;
    parent.add(obj);
    return obj;
  }
  // Slanting sun shafts in a distant, second canyon. The source sits above the ray.
  mesh(root,new T.PlaneGeometry(1320,360),`
    varying vec2 q;
    void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,`
    ${deepSkyGLSL}
    varying vec2 q; uniform sampler2D noiseMap; uniform float clock;
    void main(){
      float x=q.x-slant(.43)*q.y+12.*sin(clock*.24+q.y*.004);
      float n=texture2D(noiseMap,vec2(x*.003+clock*.012,q.y*.0004)).b;
      float d=texture2D(noiseMap,q*.003+vec2(clock*.009,0.)).r;
      float shafts=pow(.5+.5*sin(x*.14+4.*n),4.)*.4+.6*n;
      float halo=exp(-length((q-vec2(24.,158.))*vec2(.007,.006)));
      vec3 c=mix(vec3(.009,.021,.095),vec3(.012,.22,.44),smoothstep(-205.,164.,q.y));
      c*=1.-.55*seaLife.z;
      c+=deepRay(vec3(.22,.87,1.12))*halo*(.65+shafts);
      c+=vec3(.05,.38,.42)*exp(-abs(x+68.)*.011)*shafts;
      float ridge=abs(q.x+40.)+d*57.-q.y*.55;
      c*=1.-.54*smoothstep(163.,171.,ridge);
      c*=1.-.74*smoothstep(218.,224.,ridge+40.*sin(q.y*.021)+d*53.);
      c*=1.-.62*smoothstep(96.,165.,q.y+d*26.);
      gl_FragColor=vec4(c,1.);
    }`).position.set(218,-384,-295);

  // Each section is an ellipse from leading edge to trailing edge. The centre
  // stays rigid, the stroke lags toward the tips and along the chord.
  mesh(ray,new T.PlaneGeometry(2,1,112,42),`
    uniform float clock,reply;
    varying vec3 skin;
    void main(){
      float x=position.x,a=abs(x),theta=uv.y*6.283185;
      float v=.5+.5*cos(theta),body=exp(-a*a*31.);
      float chord=(1.-pow(a,1.3))*(56.+29.*body);
      float beat=clock*1.44-2.45*a-.97*(1.-v)+.68*exp(-abs(reply-.85)*2.);
      float lift=pow(a,1.64)*(35.*sin(beat)+6.);
      float depth=chord*v-49.+26.*sin(a*3.14)+a*14.;
      float y=lift+sin(theta)*(2.+11.*body)*(1.-a*a)+3.*sin(v*3.14);
      skin=vec3(x,v,sin(theta));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(110.*x,y,depth,1.);
    }`,`
    varying vec3 skin;
    uniform float clock,reply;
    void main(){
      float a=abs(skin.x),v=skin.y;
      float k=reply-a*.86-(1.-v)*.33;
      float wave=exp(-k*k*16.);
      vec3 c=mix(vec3(.008,.018,.065),vec3(.044,.12,.21),smoothstep(-.2,1.,skin.z));
      float rim=smoothstep(.92,.998,v)+.48*(1.-smoothstep(.0,.066,v));
      float ridge=a*17.+.92*v*v+.42*sin(v*4.+a*3.);
      float stripe=exp(-abs(fract(ridge)-.5)*19.)*sin(v*3.14)*smoothstep(.07,.32,a);
      float spot=length(vec2((fract(ridge)-.5)*1.6,(v-.72-.071*sin(a*35.))*4.));
      float dots=1.-smoothstep(.13,.28,spot);
      float eye=1.-smoothstep(.012,.033,length(vec2(a-.139,v-.94)));
      c+=vec3(.11,.57,.72)*(rim*.78+stripe*(.34+wave*1.9)+wave*.32);
      c+=mix(vec3(.26,1.05,1.38),vec3(1.7,.65,.12),wave)*dots*(.73+wave*1.8);
      c+=vec3(2.,.69,.12)*eye;
      gl_FragColor=vec4(c,1.);
    }`);
  // Whip tail and two curled cephalic lobes.
  function filament(side){
    const geo=new T.PlaneGeometry(1,1,8,48);
    const obj=mesh(ray,geo,`
      varying float f; uniform float clock;
      void main(){
        float s=${side.toFixed(1)},a=uv.x*6.283185;
        f=uv.y;
        vec3 p;
        if(s==0.){
          p=vec3(f*f*18.*sin(clock*1.6-f*5.),f*11.*cos(clock-f*4.),-45.-112.*f);
          p.xy+=vec2(cos(a),sin(a))*(2.4-2.2*f);
        }else{
          p=vec3(s*(10.+5.*sin(f*3.5)),1.-8.*sin(f*2.8),28.+22.*f);
          p.xy+=vec2(cos(a),sin(a))*(5.-3.6*f);
        }
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,`varying float f;void main(){
        gl_FragColor=vec4(mix(vec3(.01,.044,.106),vec3(.25,.83,.85),pow(f,5.)),1.);
      }`);
    return obj;
  }
  [-1,0,1].forEach(filament);
  // A single batch of tapered branches. The polyps follow the same wave speed as Q.
  const points=[],traits=[];
  function fan(x,y,z,size,lean,hue){
    const phase=rnd()*6.28;
    // Overlapping nodules anchor the growth back into the rock instead of a flat cut.
    const stone=new T.IcosahedronGeometry(1,0);
    for(let i=0;i<22;i++){
      const p=stone.attributes.position;
      const dx=(rnd()-.5)*size*.65;
      const r=(.032+.119*rnd())*size;
      const h=1.-Math.abs(dx)*2.1/size;
      const shade=rnd()*.13;
      for(let j=0;j<p.count;j++){
        points.push(x+dx+p.getX(j)*r,y-1+p.getY(j)*r*.52+h*1.6,
          z-6+p.getZ(j)*16);
        traits.push(-1,phase,hue,-.05-shade-.16*Math.max(0,p.getY(j)));
      }
    }
    stone.dispose();

    function branch(px,py,a,len,r,depth){
      const bend=(rnd()-.5)*.46;
      for(let i=0;i<3;i++){
        a+=bend;
        const dx=Math.cos(a),dy=Math.sin(a);
        const nx=px+dx*len/3,ny=py+dy*len/3;
        const w=depth===0&&i===2?1.03:r;
        function v(xx,yy,side){
          points.push(xx+side*w*dy,yy-side*w*dx,z);
          traits.push((yy-y)/size,phase,hue,depth===0?(i===2?1:.35):.05);
        }
        v(px,py,1);v(px,py,-1);v(nx,ny,1);
        v(nx,ny,1);v(px,py,-1);v(nx,ny,-1);
        px=nx;py=ny;
      }
      if(depth>0){
        for(const side of [-1,1]){
          branch(px,py,a*.81+.19*1.57+side*(.18+.52*rnd()),len*(.63+.23*rnd()),r*.79,depth-1);
        }
      }
    }
    for(let i=-2;i<=2;i++)branch(x,y,1.57+lean+i*.55,size*(.19+.14*rnd()),size*.026,4);
  }
  fan(126,-433,53,53,-.10,0);
  fan(91,-431,54,27,.42,.18);
  fan(308,-392,54,28,.28,.16);
  fan(340,-411,55,44,.13,.85);
  fan(312,-466,54,57,.28,1);
  fan(96,-335,53,29,-.43,.9);
  const fans=new T.BufferGeometry();
  fans.setAttribute('position',new T.Float32BufferAttribute(points,3));
  fans.setAttribute('traits',new T.Float32BufferAttribute(traits,4));
  u.source={value:new T.Vector2()};
  u.age={value:10};
  u.diver={value:new T.Vector2()};
  mesh(root,fans,`
    attribute vec4 traits;
    uniform vec2 source,diver;
    uniform float age,clock;
    varying vec3 col;
    void main(){
      float h=traits.x;
      vec3 pos=position;
      float delay=age-distance(pos.xy,source)/125.;
      float glow=exp(-delay*delay*12.);
      float wake=exp(-distance(pos.xy,diver)*.027);
      pos.x+=max(0.,h)*h*(sin(clock*1.3+traits.y+h)*2.8+7.*wake+4.*glow);
      float flicker=.7+.3*sin(traits.y+clock*1.7+position.x*.19);
      vec3 tip=mix(vec3(1.8,.64,.13),vec3(.91,.34,1.27),traits.z);
      vec3 stem=mix(vec3(.33,.069,.075),vec3(.18,.06,.32),traits.z);
      col=stem*(.34+max(0.,h))+tip*(traits.w*(.71*flicker+.44*wake+glow)+.19*glow);
      if(traits.w<0.)col=mix(vec3(.45,.44,.39),vec3(.39,.39,.58),traits.z)*(.09-traits.w)*(1.38+glow);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
    }`,`varying vec3 col;void main(){gl_FragColor=vec4(col,1.);}`);
  // A distant shoal wheels away from the travelling pulse, then regroups.
  const shoal=new T.InstancedBufferGeometry();
  const fish=[-3,0, 0,1, 3.5,0, -3,0, 3.5,0, 0,-1, -2,0, -4,1.4, -4,-1.4];
  const seeds=[];
  for(let i=0;i<58;i++)seeds.push(rnd(),rnd(),rnd(),rnd());
  shoal.setAttribute('position',new T.Float32BufferAttribute(fish,2));
  shoal.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seeds),4));
  shoal.instanceCount=seeds.length/4;
  mesh(root,shoal,`
    attribute vec4 seed;
    uniform float clock,age;
    uniform vec2 source;
    varying float glint;
    void main(){
      float a=clock*.44+seed.x*1.8+seed.z*.4;
      vec3 p=vec3(219.+149.*sin(a)+seed.y*21.,-340.+39.*cos(2.*a)+27.*(seed.z-.5),-246.+28.*cos(a));
      vec2 dir=p.xy-source;
      float d=length(dir);
      float scatter=exp(-pow(abs(age-d/125.-.27)*2.4,2.));
      p.xy+=dir/max(1.,d)*scatter*(15.+seed.w*21.);
      vec2 heading=normalize(vec2(cos(a)+.001,-.54*sin(2.*a)+.08*sin(seed.w*45.+clock)));
      float beat=sin(clock*8.+seed.w*31.);
      vec2 f=position.xy;
      f.x*=.34+.66*abs(cos(a));
      if(f.x< -1.2)f.y+=beat*.66;
      p.xy+=mat2(heading,vec2(-heading.y,heading.x))*f*(.72+.66*seed.w);
      glint=pow(.5+.5*cos(clock*2.+seed.w*34.),12.)*(.48+scatter);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,`varying float glint;void main(){
      gl_FragColor=vec4(vec3(.012,.10,.19)+glint*vec3(.31,.59,.65),1.);
    }`);
  return function update(t,p,origin,age,enabled,contact){
    const active=enabled&&S.SU.uCam.value.y < -72 && S.SU.uCam.value.y > -765;
    root.visible=S.openRift.visible=active;
    S.closedRift.visible=!active;
    for(const m of S.closedPlants)m.visible=!active;
    if(!active)return;
    u.clock.value=t;
    u.source.value.copy(origin);
    u.diver.value.set(p.x,p.y);
    u.age.value=age;
    const {x,y,z}=mantaAt(t);
    ray.position.set(x,y,z);
    ray.rotation.set(.67+.10*Math.sin(t*.53),.39*Math.cos(t*.29-1.25),.14*Math.sin(t*.52));
    u.reply.value=contact?t-contact.at:-10;
  };
}
