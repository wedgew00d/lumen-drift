// 星鯨 — a lofted body with separate, swept hydrofoils. Local -X is forward.
function createWhale(T,S,Z,wake){
  const root=new T.Group(),pod=new T.Group();
  S.scene.add(root); root.add(pod);
  const rand=Z.mulberry(7162),PI=Math.PI,tau=2*PI;
  const slot=value=>({value}),u={storm:S.SU.storm,seaLife:S.SU.seaLife,seaRay:S.SU.seaRay,clock:slot(0),age:slot(-10),dim:slot(0),noise:S.SU.tNoise,
    light:slot(new T.Vector3()),height:slot(240),song:slot(0)};
  buildVault(T,root,u,Z,wake,S.garden);
  const clamp=x=>Math.max(0,Math.min(1,x));
  // Cross sections: x, axis height, vertical radius, half beam.
  const ribs=[[-154,0,0,0],[-153,.7,5,6],[-148,1,11,15],[-135,1,17,23],
    [-112,1,24,31],[-84,1,32,35],[-54,1,36,36],[-17,1,36,33],
    [13,.3,32,27],[42,-2,25,20],[76,-5,16,12],[109,-7,10,7],
    [137,-6,6,6],[149,-5,4,9],[159,-5,0,0]];
  function sample(knots,f){
    const t=clamp(f)*(knots.length-1),i=Math.min(knots.length-2,Math.floor(t)),v=t-i;
    const a=knots[Math.max(i-1,0)],b=knots[i],c=knots[i+1],d=knots[Math.min(i+2,knots.length-1)];
    return b.map((m,k)=>m+.5*v*(c[k]-a[k]+v*(2*a[k]-5*m+4*c[k]-d[k]+v*(3*(m-c[k])+d[k]-a[k]))));
  }
  const warp=`
    uniform float clock,age;
    // A vertical travelling wave increases towards the tail. Flex the flukes
    // and rotate the two long pectorals about their shoulders.
    vec3 bend(vec3 p,float wing){
      float x=p.x,t=clock*1.29;
      float tail=smoothstep(-30.,184.,x);
      float s=sin(t-.023*x);
      p.y+=3.4*sin(t*.55-.012*x)+tail*(34.*s+.27*p.z);
      p.z+=tail*9.*sin(t*.53-.022*x);
      if(wing>.0){
        float a=wing*(.34*sin(t*.64+wing*.6)-.08);
        vec2 q=vec2(p.y+10.,abs(p.z)-24.);
        vec2 h=mat2(cos(a),sin(a),-sin(a),cos(a))*q;
        p.y=h.x-10.;p.z=sign(p.z)*(24.+h.y);
      }
      return p;
    }
    float wake(float x){
      float r=age-max(0.,x+85.)*.005;
      return exp(-r*r*15.);
    }`;
  const verts=[],traits=[],idx=[];
  function grid(rows,cols,fn){
    const start=verts.length/3;
    for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
      const [p,tag]=fn(i/rows,j/cols);
      verts.push(...p);traits.push(...tag);
      const a=start+i*(cols+1)+j,b=a+cols+1;
      if(i<rows&&j<cols)idx.push(a,b,a+1,b,b+1,a+1);
    }
  }
  function body(f,a){
    const [x,y,ry,rz]=sample(ribs,f);
    return [x,y+ry*Math.sin(a),rz*Math.cos(a)*(1-.06*Math.sin(a))];
  }
  grid(108,60,(f,g)=>[body(f,g*tau),[0,0,Math.sin(g*tau),f]]);
  // Each fin has a convex leading edge, thin trailing edge and a row of
  // smaller scallops. The tail is a pair of asymmetric, notched flukes.
  for(const side of [-1,1]){
    grid(44,16,(f,g)=>{
      const [x,y,z,r]=sample([[-55,-7,20,13],[-48,-14,34,18],[-30,-28,53,14],
        [-8,-42,70,11],[25,-52,83,6],[43,-53,88,0]],f);
      const c=Math.cos(tau*g),w=Math.sin(tau*g);
      return [[x+r*c+Math.sin(f*60)*Math.max(0,c)*1.3,y+4*w*(1-f)+5*c*f*(1-f),side*(z+w*r*.15)],
        [1,f,c,f]];
    });
    grid(42,18,(f,g)=>{
      const [x,y,z,r]=sample([[140,-6,0,11],[148,-6,17,20],[158,-4,36,18],
        [171,-1,54,10],[187,5,66,0]],f);
      const c=Math.cos(g*tau);
      return [[x+c*r,y+Math.sin(g*tau)*r*.22+4*c*f,side*z],[2,0,c,f]];
    });
  }
  grid(20,12,(f,g)=>{
    const [x,y,r]=sample([[45,17,20],[53,23,13],[61,31,7],[73,35,0]],f);
    return [[x+r*Math.cos(g*tau),y,r*.35*Math.sin(g*tau)],[3,0,Math.cos(g*tau),f]];
  });
  const skin=new T.BufferGeometry();
  skin.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  skin.setAttribute('mark',new T.Float32BufferAttribute(traits,4));
  skin.setIndex(idx);skin.computeVertexNormals();
  const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:u,
    vertexShader:warp+`
    attribute vec4 mark;
    varying vec4 tag;
    varying vec3 local,N,V,pos;
    void main(){
      tag=mark;local=position;
      vec3 p=bend(local,mark.y);
      vec3 a=normalize(cross(normal,abs(normal.y)<.95?vec3(0,1,0):vec3(1,0,0)));
      vec3 b=cross(normal,a);
      vec3 na=bend(local+a*.3,mark.y)-p,nb=bend(local+b*.3,mark.y)-p;
      N=normalMatrix*normalize(cross(na,nb));
      vec4 eye=modelViewMatrix*vec4(p,1.);
      V=-eye.xyz;pos=(modelMatrix*vec4(p,1.)).xyz;
      gl_Position=projectionMatrix*eye;
    }`,
    fragmentShader:warp+`
      uniform sampler2D noise;
      uniform vec4 seaLife,storm;
      varying vec4 tag;
      varying vec3 local,N,V,pos;
      float line(float x,float w){return 1.-smoothstep(w,w+max(.003,fwidth(x)),abs(x));}
      void main(){
        vec3 n=normalize(N),v=normalize(V);
        if(dot(n,v)<0.)n=-n;
        float f=tag.w,x=local.x,y=tag.z;
        float rim=pow(1.-max(0.,dot(n,v)),2.3);
        float key=max(0.,dot(n,normalize(vec3(-.26,.94,.32))));
        vec2 q=vec2(x,local.y+.36*abs(local.z));
        float clouds=texture2D(noise,q*.005).r;
        float small=texture2D(noise,q*.019).b;
        float glint=pow(.5+.5*sin(pos.x*.074+pos.z*.15+small*3.+clock*.64),4.);
        float flash=wake(x);
        vec3 blue=vec3(.014,.057,.18)*(.45+clouds*1.25);
        vec3 c=blue+vec3(.025,.28,.41)*key*key*(.54+small+.73*glint);
        float fire=0.,stripe=0.;
        if(tag.x<.5){
          float lip=-.19+.30*exp(-pow(abs((x+148.)/42.),2.))+.052*sin(.046*x);
          float throat=1.-smoothstep(lip-.035,lip+.065,y);
          float furrow=(y-lip)*(31.+9.*f)+.26*sin(x*.09);
          float pleat=.57+.25*sin(furrow)+.18*cos(2.*furrow);
          vec3 belly=mix(vec3(.076,.068,.21),vec3(.27,.73,.77),.34+pleat*.39+.21*clouds);
          c=mix(c,belly*(.43+.39*key+.23*glint),throat*(1.-smoothstep(-42.,84.,x)));
          c*=1.-.93*line(y-lip,.022)*(1.-smoothstep(-93.,-68.,x));
          float lane=.07+.11*sin(.032*x)+.0016*x;
          float bands=lane+.06*sin(x*.067+small*.41);
          float rear=smoothstep(-97.,-43.,x);
          stripe=line(y-bands,.005)*rear*.64+line(y-bands-.09,.003)*rear*.35;
          stripe+=line(y-lip+.052,.006)*(1.-smoothstep(-130.,-75.,x))*.49;
          float arcs=sin(x*.134-3.8*asin(clamp(y,-.998,.998))+small*1.3);
          stripe+=pow(max(0.,arcs),8.)*smoothstep(.19,.8,y)*(.14+.31*key);
          fire=exp(-abs(y-lane)*4.)*rear;
        }else{
          float veins=pow(.5+.5*sin(f*68.+y*3.),5.);
          c+=vec3(.11,.18,.41)*veins*.46;
          stripe=(smoothstep(.66,1.,abs(y))+.55*smoothstep(.6,1.,f))*(.7+veins*.47);
          fire=.4+f*.6;
        }
        float run=pow(.5+.5*cos(x*.074-clock*1.45+local.y*.11),6.);
        c+=vec3(.21,.045,.48)*(fire+stripe*1.4)*seaLife.z*(.26+1.5*run);
        c+=vec3(.9,.23,.085)*(seaLife.y+.43*seaLife.x)*(rim*.83+key*key*.29);
        c+=vec3(.05,1.12,1.64)*stripe*(.49+small*.44);
        c+=vec3(.26,.065,.62)*(.19+fire)*glint*.4;
        c+=mix(vec3(.44,.12,.78),vec3(.14,1.04,1.48),key)*rim*(.47+.37*glint);
        // Let the backlight cut a crisp dorsal edge without losing the star organs.
        vec3 edge=vec3(.56,1.23,2.08)*rim*(.14+key*key*2.4);
        c=mix(c,c*.21+edge+vec3(.05,.24,.59)*stripe,storm.w);
        c+=vec3(1.9,.58,.132)*flash*(.09+stripe+fire*.55+rim*.4);
        gl_FragColor=vec4(c,1.);
      }`});
  const skinMesh=new T.Mesh(skin,mat);skinMesh.frustumCulled=false;pod.add(skinMesh);
  // Star organs follow the same deformation as the skin, including the
  // far side of the animal when it turns. Each iris has its own dark pupil.
  const stars=[],props=[];
  function bud(p,r,kind,phase){stars.push(...p);props.push(r,kind,phase);}
  for(const side of [-1,1]){
    for(let i=0;i<1250;i++){
      const f=.16+rand()*.736, [x]=sample(ribs,f);
      const lane=.07+.11*Math.sin(.032*x)+.0016*x;
      const a=i<380?lane+(rand()-.5)*.28:.05+rand()*1.31;
      const p=body(f,a);p[2]=side*(p[2]+.36);
      if(x< -64&&p[1]<1)continue;
      bud(p,.45+rand()**4*1.64,0,rand()*tau);
    }
    for(let i=0;i<36;i++){
      const f=.354+i/81,[x]=sample(ribs,f),a=.08+.11*Math.sin(.032*x)+.0016*x;
      const p=body(f,a);p[2]=side*(p[2]+.52);
      bud(p,1.65+.71*Math.sin(i*.75),1,i*.35);
    }
    bud([-82,-3.6,side*35.7],13,2,0);
  }
  const sparkle=new T.BufferGeometry();
  sparkle.setAttribute('position',new T.Float32BufferAttribute(stars,3));
  sparkle.setAttribute('spec',new T.Float32BufferAttribute(props,3));
  const motes=new T.Points(sparkle,new T.ShaderMaterial({
    depthWrite:false,transparent:true,uniforms:u,
    vertexShader:warp+`
      uniform float height;
      attribute vec3 spec;varying vec3 v;
      void main(){
        vec4 eye=modelViewMatrix*vec4(bend(position,0.),1.);
        float k=wake(position.x);
        float tw=.52+.48*sin(clock*1.6+spec.z+position.x*.052);
        v=vec3(spec.y,k,tw);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(height*.5*projectionMatrix[1][1]*spec.x/(-eye.z)*(spec.y>1.5?1.:2.2+.54*tw+k),2.,38.);
      }`,
    fragmentShader:`varying vec3 v;
      uniform vec4 seaLife;
      void main(){
        vec2 q=gl_PointCoord-.5;
        float r=length(q);
        if(r>.5)discard;
        if(v.x>1.5){
          vec3 c=mix(vec3(.003,.005,.03),vec3(2.4,1.24,.26),exp(-65.*abs(r-.225))+.55*smoothstep(.12,.18,r)*(1.-smoothstep(.2,.29,r)));
          c+=vec3(2.4)*exp(-length(q+vec2(.09,.11))*31.);
          gl_FragColor=vec4(c,1.-smoothstep(.26,.49,r));
        }else{
          vec3 tint=mix(vec3(.14,1.52,2.),vec3(2.8,1.27,.32),max(v.y,v.x*.65));
          tint=mix(tint,vec3(1.54,.6,2.04),seaLife.z*v.z*(1.-v.y));
          gl_FragColor=vec4(tint*(.52+.58*v.z+v.y),min(1.,1.35*exp(-r*r*34.)+.1*exp(-r*r*9.)));
        }
      }`
  }));
  motes.renderOrder=4;pod.add(motes);

  // Heading follows the tangent of the orbit. The high point of the tail
  // stroke lags the spine. A short roll exposes the opposite fluke on turns.
  function pose(t){
    const a=t*.116-.32;
    pod.position.set(1540-153*Math.sin(a),-792+12*Math.sin(t*.38+.5),-199+105*Math.cos(a));
    pod.rotation.set(.27+.16*Math.cos(t*.6),Math.atan2(-105*Math.sin(a),153*Math.cos(a)),
      -.058+.078*Math.sin(t*.62),'YZX');
    pod.updateMatrixWorld(true);
  }
  const eye=new T.Vector3();
  function eyeAt(t){
    pose(t);
    const side=Math.cos(t*.116-.32)>=0?1:-1;
    return eye.set(-82,-3.6+3.4*Math.sin(t*1.29*.55+.984),side*35.7).applyMatrix4(pod.matrixWorld);
  }
  function contact(x,y,t,cx,cy){
    let dt=0;
    for(let i=0;i<6;i++){
      eyeAt(t+dt);
      const k=250/(250-eye.z);
      dt=Math.hypot(cx+(eye.x-cx)*k-x,cy+(eye.y-cy)*k-y)/125;
    }
    return {at:t+dt,sounded:false};
  }
  // Reuse the two grotto light slots after the source rocks have gone
  // off screen. Their contribution in the vault is a stylised bounce near
  // the swimming plane, so it can catch the suit at the real animal's depth.
  const cold=S.spurLight.l,warm=S.fanLight.l;
  const spur=cold.position.clone(),fan=warm.position.clone();
  const blue=cold.color.clone(),amber=warm.color.clone();
  const glint=new T.Vector3();
  // Project a point on each fluke onto the same plane that the diver stirs.
  // Differentiate the flex, not screen position: moving the camera cannot
  // impart momentum. The two samples are on the trailing edge of the loft.
  const jets={a:new T.Vector4(),b:new T.Vector4(),gold:0,weight:0};
  const fluke=new T.Vector3(),aft=new T.Vector3();
  function flukeJet(out,side,t,cam){
    const x=181,z=side*54,phase=t*1.29;
    const f=clamp((x+30)/214),s=f*f*(3-2*f);
    const lift=phase*.55-.012*x,beat=phase-.023*x;
    fluke.set(x,2+3.4*Math.sin(lift)+s*(34*Math.sin(beat)+.27*z),
      z+s*9*Math.sin(phase*.53-.022*x)).applyMatrix4(pod.matrixWorld);
    const k=cam.z/(cam.z-fluke.z);
    const stroke=(3.4*.55*Math.cos(lift)+s*34*Math.cos(beat))/36;
    const gain=clamp((k-.32)/.47)*(.16+.84*Math.abs(stroke))*(1+.65*jets.gold);
    // Force is expressed in velocity cells/s². A little rearward thrust
    // separates the counter-rotating vortices on successive half strokes.
    out.set(cam.x+(fluke.x-cam.x)*k,cam.y+(fluke.y-cam.y)*k,
      gain*75*aft.x,gain*(100*stroke+26*aft.y));
  }
  function update(t,echo,h,width,enabled,lighting,relay=()=>0){
    const cam=S.SU.uCam.value;
    cold.position.copy(spur);warm.position.copy(fan);
    cold.color.copy(blue); warm.color.copy(amber);
    root.visible=cam.x+width*.5>1110 && cam.x-width*.5<1990 && cam.y< -365;
    if(!root.visible)return null;
    eyeAt(t);
    u.clock.value=t;u.height.value=h;u.age.value=echo?t-echo.at:-20;
    u.song.value=enabled&&echo?Math.exp(-(((u.age.value-.59)*2.0)**2)):0;
    if(enabled)u.song.value=Math.max(u.song.value,.84*relay(eye.x,eye.y));
    if(enabled)u.light.value.copy(eye);else u.light.value.set(0,0,0);
    pod.visible=enabled;
    const near=clamp((pod.position.z+316)/210);
    if(cam.x>1170){
      cold.position.set(eye.x,eye.y,-38);
      cold.intensity=enabled&&lighting?1.7*near*clamp((cam.x-1170)/180):0;
    }
    if(cam.x>1340){
      const along=clamp(u.age.value/1.19);
      glint.set(-85+along*238,-8,0).applyMatrix4(pod.matrixWorld);
      warm.position.set(glint.x,glint.y,-24);
      warm.intensity=enabled&&lighting?3.1*u.song.value*(.36+.64*near)*clamp((cam.x-1340)/62):0;
    }
    if(!enabled || cam.x+width*.5<1230)return null;
    jets.gold=Math.exp(-(((u.age.value-1.28)*3.1)**2));
    aft.set(1,0,0).transformDirection(pod.matrixWorld);
    flukeJet(jets.a,-1,t,cam);
    flukeJet(jets.b,1,t,cam);
    jets.weight=clamp((Math.hypot(jets.a.z,jets.a.w)+Math.hypot(jets.b.z,jets.b.w))/148);
    return jets;
  }
  // Collision proxies follow the same path and bend phase as the whale.
  const hull=ribs.slice(2,-2).map(([x,y,r])=>Object.assign(new T.Vector3(),{r:r+3}));
  function clearance(t){
    pose(t);
    for(let i=0;i<hull.length;i++){
      const [x,y]=ribs[i+2],k=clamp((x+30)/214),w=k*k*(3-2*k),a=t*1.29;
      hull[i].set(x,y+3.4*Math.sin(a*.55-.012*x)+w*34*Math.sin(a-.023*x),
        w*9*Math.sin(a*.53-.022*x)).applyMatrix4(pod.matrixWorld);
    }
    return hull;
  }
  return {update,contact,pod,eye,jets,clearance,dim:u.dim,get song(){return u.song.value;}};
}
