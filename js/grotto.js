// Starfall Grotto. All geometry and light patterns are seeded at startup.
function createGrotto(T,S,Z){
  const group=new T.Group(),rnd=Z.mulberry(26871),TAU=Math.PI*2;
  S.scene.add(group);
  const u={storm:S.SU.storm,seaLife:S.SU.seaLife,seaRay:S.SU.seaRay,clock:S.SU.uTime,noise:S.SU.tNoise,cascade:{value:0},age:{value:-10},origin:{value:new T.Vector2()},
    height:{value:240},glow:S.terrain.reply};
  function layer(geo,vs,fs,options={}){
    const mesh=new T.Mesh(geo,new T.ShaderMaterial({
      uniforms:u,vertexShader:vs,fragmentShader:fs,side:T.DoubleSide,...options
    }));
    group.add(mesh);
    return mesh;
  }
  const worldVS=`
    varying vec3 P;
    void main(){
      vec4 w=modelMatrix*vec4(position,1.);
      P=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;
    }`;
  // Distant, cool galleries recede behind the golden fan.
  layer(new T.PlaneGeometry(718,640),worldVS,`
    varying vec3 P;
    uniform sampler2D noise;
    ${deepSkyGLSL}
    uniform float clock,glow;
    void main(){
      vec2 q=P.xy-vec2(941.,-849.);
      vec2 uv=P.xy*.0027;
      float fog=texture2D(noise,uv+vec2(.004*clock,0.)).r;
      float fleck=texture2D(noise,uv*2.8).r;
      float a=exp(-abs(q.x-.19*q.y+23.)*.008)*smoothstep(-241.,124.,q.y);
      vec3 c=mix(vec3(.004,.018,.078),vec3(.014,.086,.23),fog);
      c+=deepRay(vec3(.011,.49,.67))*a*(.61+fog*.65);
      for(int i=0;i<3;i++){
        float id=float(i);
        float x=q.x*(.026+id*.015)+id*61.;
        float rock=texture2D(noise,vec2(floor(x*4.)*.017,id*.26)).r;
        float h=-224.+id*41.+rock*103.+(fleck-.5)*32.+abs(q.x+24.)*(.48-id*.09);
        float lip=smoothstep(h+1.,h+6.,q.y);
        c=mix(vec3(.008,.074,.16)*(.83+.47*rock)*(1.-id*.24),c,lip);
        c+=vec3(.019,.13,.12)*exp(-abs(q.y-h)*.24)*rock;
      }
      c+=vec3(.27,.051,.022)*(.54+glow)*exp(-length(q-vec2(62.,-42.))*.017);
      c=mix(vec3(.006,.023,.064),c,smoothstep(558.,752.,P.x));
      gl_FragColor=vec4(c,1.);
    }`).position.set(894,-832,-180);
  // A curtain of refracted light at a second depth, with a slowly moving focus.
  layer(new T.PlaneGeometry(665,482),worldVS,`
    varying vec3 P;
    uniform sampler2D noise;
    ${deepSkyGLSL}
    uniform float clock;
    void main(){
      float d=max(0.,-P.y-668.);
      float x=(P.x-952.+slant(.25)*d)/(1.+d*.0027);
      float flick=texture2D(noise,vec2(x*.004,clock*.021)).r;
      float shaft=texture2D(noise,vec2(x*.006+flick*.09,clock*.016)).b;
      float fine=texture2D(noise,vec2(x*.014-flick*.041,.008*clock)).b;
      float l=(.28+.86*pow(shaft,3.)+.39*pow(fine,6.))*exp(-x*x*.00022-d*.008);
      gl_FragColor=vec4(deepRay(vec3(.14,.88,1.02))*l*.93,1.);
    }`,{blending:T.AdditiveBlending,transparent:true,depthWrite:false}).position.set(926,-839,-111);

  // Each fan is a hierarchy of tapered, faceted tubes. Terminals share
  // their deformation with the polyps, including on a paused comparison.
  const xyz=[],traits=[],stars=[],buds=[];
  function seed(p,tone,size,sway){
    stars.push(...p);buds.push(tone,size,sway,rnd());
  }
  function tube(path,tone,level){
    let prev;
    for(const node of path){
      const {p,width,a,sway}=node;
      const circle=[];
      for(let k=0;k<5;k++){
        const t=k*TAU/5;
        circle.push([p[0]+width*Math.cos(a)*Math.cos(t),p[1]-width*Math.sin(a)*Math.cos(t),p[2]+width*Math.sin(t)]);
      }
      if(prev){
        for(let k=0;k<5;k++){
          const j=(k+1)%5,lum=.62+.49*Math.sin(k*TAU/5);
          for(const id of [k,k+5,j,j,k+5,j+5]){
            xyz.push(...(id<5?prev.circle:circle)[id%5]);
            traits.push(tone,level,id<5?prev.sway:sway,lum);
          }
        }
      }
      prev={circle,sway};
    }
  }
  function fan(x,y,z,scale,angle,tone,order){
    function branch(base,a,len,width,n,depth){
      const path=[],side=rnd()>.5?1:-1;
      let p=base;
      for(let k=0;k<=6;k++){
        const f=k/6;
        if(k){
          a+=.32*(rnd()-.5)-.075*Math.sin(a-angle);
          p=[p[0]+Math.sin(a)*len/6,p[1]+Math.cos(a)*len/6,p[2]+(rnd()-.5)*len*.18];
        }
        const sway=Math.min(1,Math.max(0,(p[1]-y)/107))**2;
        path.push({p,a,sway,width:width*(1.-f*(n?.46:.91))});
        if(n<=1 && (k===6 || rnd()<.27))seed(p,tone,scale*(k===6?1.7:1.1)*(.5+rnd()),sway);
      }
      tube(path,tone,depth/order);
      if(n<1)return;
      const place=path[3+Math.floor(rnd()*3)];
      branch(p,a+side*(.17+.21*rnd()),len*(.69+.16*rnd()),width*.63,n-1,depth+1);
      branch(place.p,place.a-side*(.42+.52*rnd()),len*(.51+.39*rnd()),width*.51,n-1,depth+1);
    }
    for(let i=-3;i<=3;i++){
      const a=i*.466+angle+.14*(rnd()-.5);
      branch([x,y,z+3*scale*(rnd()-.5)],a,scale*(31+13*rnd()),scale*(2.6+2*rnd()),order,0);
    }
  }
  fan(992,-939,-25,1.07,.06,.97,5);
  fan(978,-946,-34,.67,-.69,.84,4);
  fan(1016,-948,-40,.56,1.04,.89,4);
  for(const [x,d,s,tone] of [[611,980,.21,.03],[696,897,.16,.21],[800,888,.15,.92],
      [845,948,.30,.17],[884,963,.18,.08],[1092,963,.34,.16],[1122,949,.15,.96]]){
    let base=d;
    while(base<1024&&!Z.solid(x,-base))base++;
    fan(x,-base-4,-8,s,rnd()-.5,tone,2);
  }
  // The entrances are marked by strings of cool hanging polyps.
  for(let i=0;i<49;i++){
    const x=592+rnd()*554,d=Z.roof(x)-6,len=12+Math.pow(rnd(),2)*45;
    const path=[],z=-13-rnd()*34;
    for(let k=0;k<=12;k++){
      const f=k/12,a=.15*Math.sin(i+f*8.);
      const p=[x+Math.sin(f*7.+i)*2.6*f,-d-f*len,z];
      path.push({p,width:.73*(1.-.75*f),sway:f*f,a});
      if(k===12||(k>5&&rnd()<.24))seed(p,.055,k===12?1.85:.75,f*f);
    }
    tube(path,.07,.35);
  }
  // Smaller crusts pick out the traversable edge, leaving the routes clear.
  for(let i=0;i<145;i++){
    const x=598+rnd()*544;
    const d=Z.floorAt(x);
    seed([x,-d+rnd()*5,-3-rnd()*17],rnd()>.28?.12:.91,.5+1.1*rnd(),0);
  }
  const deformation=`
    uniform float clock,age,cascade;
    uniform vec4 seaLife;
    uniform vec2 origin;
    attribute vec4 bud;
    varying vec3 tint;
    vec3 place(){
      vec3 p=position;
      p.x+=bud.z*(3.4*sin(clock*.93+p.y*.041)+1.9*sin(clock*.51+p.x*.039));
      p.y+=bud.z*1.7*sin(clock*1.1+p.x*.08);
      return p;
    }
    float response(vec3 p){
      float arrival=age-length(origin-p.xy)/125.;
      return max(exp(-39.*(arrival-.08)*(arrival-.08)),cascade);
    }
  `;
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('bud',new T.Float32BufferAttribute(traits,4));
  layer(geo,deformation+`
    void main(){
      vec3 p=place();
      float heat=response(p);
      vec3 coral=mix(vec3(.34,.051,.026),vec3(1.58,.62,.14),pow(bud.y,1.9));
      vec3 blue=mix(vec3(.007,.054,.118),vec3(.04,.77,.84),bud.y);
      tint=mix(blue,coral,bud.x)*bud.w*(.75+.16*sin(p.y*.12+clock));
      tint+=mix(vec3(.17,.92,1.),vec3(1.,.54,.13),bud.x)*heat*(.42+bud.y);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,'varying vec3 tint; void main(){gl_FragColor=vec4(tint,1.);}');
  const dots=new T.BufferGeometry();
  dots.setAttribute('position',new T.Float32BufferAttribute(stars,3));
  dots.setAttribute('bud',new T.Float32BufferAttribute(buds,4));
  const polyps=new T.Points(dots,new T.ShaderMaterial({
    uniforms:u,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    vertexShader:deformation+`
      uniform float height;
      void main(){
        vec3 p=place();
        float flash=response(p),tw=.5+.5*sin(clock*1.4+bud.w*38.+p.y*.14);
        tint=mix(vec3(.07,1.03,1.38),vec3(1.43,.57,.12),bud.x)*(.37+tw*.61+.63*flash);
        float rising=pow(.5+.5*cos(p.y*.17-clock*2.3+p.x*.06),4.);
        tint+=seaLife.z*vec3(.39,.51,1.18)*(.13+rising);
        tint+=vec3(1.4,1.2,.54)*(.74*flash+.37*pow(tw,9.));
        vec4 eye=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((3.27+flash*1.07)*bud.y*height*.5*projectionMatrix[1][1]/(-eye.z),2.,27.);
      }`,
    fragmentShader:`
      varying vec3 tint;
      void main(){
        vec2 q=gl_PointCoord-.5;
        float d=dot(q,q);
        gl_FragColor=vec4(tint*(1.12*exp(-d*98.)+.12*exp(-d*16.)),1.);
      }`
  }));
  polyps.renderOrder=3;group.add(polyps);

  function update(t,origin,age,height,lighting,span,relay){
    const eye=S.SU.uCam.value;
    group.visible=eye.x+span*.5>448 && eye.x-span*.5<1395 && eye.y< -453;
    u.origin.value.copy(origin);u.age.value=age;u.height.value=height;
    const delta=age-Math.hypot(origin.x-984,origin.y+889)/125;
    u.cascade.value=relay(984,-889)*.68;
    u.glow.value=lighting?Math.max(u.cascade.value,Math.exp(-(((delta-.23)*3.2)**2))):0;
    S.fanLight.l.intensity=lighting ? .85+1.45*u.glow.value : 0;
    S.spurLight.l.intensity=lighting ? .61+.13*Math.cos(t*1.19) : 0;
  }
  return {group,update};
}
