// 玻璃の鼓動 — isolated, premultiplied layer for the large medusa.
// Scene depth still cuts out the diver and the foreground rock at the native dot scale.
function glassMedusa(T,pmat,mkRT,pass,seaLife,storm){
  const scene=new T.Scene(),root=new T.Group();
  scene.add(root);
  const slot=value=>({value});
  const U={
    seaLife,storm,optics:slot(false),mag:slot(1),hush:slot(0),cascade:slot(0),clock:slot(0),stroke:slot(0),beat:slot(0),arrival:slot(-10),diffuseBell:slot(true),
    zScene:slot(null),pixels:slot(new T.Vector2()),beam:slot(new T.Vector3()),
    lamp:slot(new T.Vector3()),power:slot(0),history:slot(null),follow:slot(false)
  };
  const shared=`
    uniform float clock,stroke,beat,arrival,cascade,hush;
    uniform vec4 seaLife,storm;
    uniform bool optics;
    const float TAU=6.28318530718;
    float gauss(float x){return exp(-x*x);}
    float wave(float delay){return max(gauss((arrival-delay)*4.8),.88*cascade);}
    // The lip contracts more than the apex. Sixteen lobes carry the marginal organs.
    vec3 cap(float a,float s,float lining){
      float theta=1.68*s;
      float edge=pow(s,4.);
      float rib=cos(16.*a);
      float r=(60.-stroke*(3.+9.*s*s)-lining*3.3)*sin(theta);
      r*=1.+(.019*rib+.007*cos(8.*a))*s*s;
      float h=(43.+9.*stroke-lining*7.5)*cos(theta)+2.;
      h+=edge*(2.3*rib+1.4*sin(3.*a+clock*1.38)+2.6*lining);
      return vec3(cos(a)*r,h,sin(a)*r);
    }
  `;
  const optical=`
    uniform sampler2D zScene;
    uniform vec2 pixels;
    void emit(vec3 radiance,float opacity){
      if(gl_FragCoord.z >= texture2D(zScene,gl_FragCoord.xy/pixels).r)discard;
      gl_FragColor=vec4(max(vec3(0.),radiance)*(1.-.968*hush),clamp(opacity,0.,1.));
    }
  `;
  function batch(geo,order,vs,fs,extra={}){
    const mesh=new T.Mesh(geo,new T.ShaderMaterial({
      uniforms:{...U,...extra},vertexShader:shared+vs,fragmentShader:shared+optical+fs,
      transparent:true,depthTest:false,depthWrite:false,side:T.DoubleSide,
      blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
      extensions:{derivatives:true}
    }));
    mesh.frustumCulled=false;
    mesh.renderOrder=order;
    root.add(mesh);
    return mesh;
  }

  // Draw the rear hemisphere first, then anatomy, inner lining and outer face.
  const dome=new T.PlaneGeometry(1,1,144,36);
  const shellVS=`
    uniform float lining;
    varying vec2 st;
    varying vec3 P,N;
    void main(){
      float a=uv.x*TAU,s=uv.y;
      vec3 p=cap(a,s,lining);
      vec3 ds=cap(a,s+.002,lining)-cap(a,s-.002,lining);
      vec3 da=cap(a+.003,max(.01,s),lining)-cap(a-.003,max(.01,s),lining);
      N=mat3(modelMatrix)*normalize(cross(da,ds));
      st=uv;
      vec4 w=modelMatrix*vec4(p,1.);
      P=w.xyz;
      gl_Position=projectionMatrix*viewMatrix*w;
    }`;
  // Slopes in screen space, before converting the optical path to pixels.
  // Keep the grazing rim stable and let the inner interface bend in reverse.
  const lensMath=`
    varying vec2 st;
    varying vec3 P,N;
    float thickness(float s,float a,float nv){
      return clamp((.68-.48*s+.04*cos(a*16.))/(.23+abs(nv)),.08,2.);
    }
    vec2 bendRay(vec3 V,vec3 n,float nv){
      vec3 ray=refract(-V,n,1./1.09);
      return (ray.xy/max(.42,-ray.z)+V.xy/max(.42,V.z))*smoothstep(.015,.29,nv);
    }`;
  const shellFS=lensMath+`
    uniform sampler2D below;
    uniform float face,lining,power,mag;
    uniform vec3 lamp,beam;
    uniform bool diffuseBell;
    float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
    void main(){
      vec3 V=normalize(cameraPosition-P),n=normalize(N);
      float nv=dot(n,V);
      if(nv*face<0.)discard;
      float s=st.y,a=st.x*TAU;
      float rim=pow(1.-min(abs(nv),1.),3.8);
      float nerve=st.x*16.+.037*sin(6.*s+4.*a)+.016*sin(17.*s+8.*a);
      float d=abs(fract(nerve+.5)-.5);
      float fw=clamp(fwidth(nerve),.01,.18);
      float mainVein=gauss(d/(.017+.53*fw))*.05/(fw+.03);
      float twig=abs(d-.31*smoothstep(.39,.83,s)-.025*sin(s*26.+a*8.));
      float veins=mainVein+.47*gauss(twig/(.017+fw*.52))*smoothstep(.35,.62,s);
      veins*=smoothstep(.09,.35,s);
      float border=gauss((s-.974)*66.)+.58*gauss((s-.927)*128.);
      float bead=gauss((s-.966)*32.)*gauss(d*17.);
      float fire=wave(.18+.68*s);
      vec2 cell=st*vec2(133.,40.);
      float seed=hash(floor(cell));
      float dots=step(.88,seed)*gauss(length(fract(cell)-.5)*4.8)*smoothstep(.19,.51,s);
      float thick=thickness(s,a,nv);
      vec3 toLamp=lamp-P;
      float pool=smoothstep(.79,.98,dot(-normalize(toLamp),beam))*power*exp(-length(toLamp)*.006);
      vec3 sun=normalize(vec3(-.57,.76,.36));
      float spec=pow(max(0.,dot(reflect(-V,n),sun)),35.);
      vec3 blue=mix(vec3(.011,.04,.29),vec3(.005,.19,.34),s);
      vec3 col=blue*(.21+.08*stroke+.28*rim);
      // Approximate soft scattering by a wrapped key, optical thickness and
      // the attenuation from a pulsing source inside the tissue.
      if(diffuseBell){
        float wrap=clamp((dot(n,sun)+.62)/1.62,0.,1.);
        vec3 transmitted=exp(-vec3(1.7,.67,.31)*thick);
        col+=transmitted*(.018+.103*wrap+.09*rim);
        col+=vec3(.51,.18,.26)*gauss((s-.38)*3.)*(.13+stroke*.26+fire*.72)*(.45+thick*.32);
        col+=vec3(.68,.57,.32)*pool*wrap*(.16+.31*thick);
      }
      col+=vec3(.31,.88,1.)*(.90*rim+1.27*spec);
      col+=mix(vec3(.21,.92,1.16),vec3(1.38,.47,.21),fire)
           *(veins*(1.01+1.12*fire)+border*.98+dots*(1.49+.32*sin(seed*67.+clock*2.)));
      col+=vec3(1.45,1.25,.85)*bead*(1.+fire);
      float lace=abs(sin(6.*a+11.*s+1.4*sin(18.*a+5.*s)));
      col+=vec3(.035,.22,.49)*pow(lace,15.)*.48;
      float scallop=.78+.054*cos(16.*a)+.017*sin(32.*a);
      float arc=gauss((s-scallop)*129.);
      col+=vec3(.18,.61,.8)*arc*(.32+fire*.87);
      float fine=pow(.5+.5*cos(96.*a+sin(22.*s+8.*a)),10.);
      col+=vec3(.05,.41,.66)*fine*smoothstep(.79,.95,s);
      col+=vec3(.62,.93,1.3)*pow(spec,3.);
      float alpha=.22+.12*thick+.23*rim;
      float k=face<0.?.27:mix(1.,.20,lining);
      if(!optics || face<0.) {
        emit(col*k,alpha*k);
        return;
      }
      // The inner canals carry intermittent warm motes through the cool gel.
      float cycle=fract(s*3.3-.34*clock+.45*cos(floor(nerve+.5)*TAU*5./16.));
      float motes=gauss((cycle-.5)*12.)*gauss(d*14.)*smoothstep(.22,.45,s);
      col+=vec3(1.42,.7,.38)*motes*(.54+fire);
      col+=vec3(.26,.68,1.)*dots*gauss(sin(seed*29.+clock*1.47)*2.6);
      vec3 reflected=reflect(-V,n);
      float fres=.015+.985*pow(1.-clamp(nv,0.,1.),5.);
      // A moving arc of skylight is pinched at each lobe. Leave dark gaps
      // between highlights so the warm organs read through the dome.
      float tilt=.052*sin(2.*a+clock*.61)+.019*cos(16.*a);
      float arcDist=s-.46-tilt;
      float glint=gauss(arcDist*92.)+.26*gauss(arcDist*32.);
      float broken=pow(.5+.5*sin(7.*a+2.*cos(3.*a+clock*.37)),3.);
      float ribbon=glint*(.14+.86*broken)*smoothstep(-.13,.43,reflected.y);
      float sky=smoothstep(-.24,.71,reflected.y);
      vec3 sheen=mix(vec3(.71,.12,.52),vec3(.38,.94,1.2),sky);
      float chase=pow(.5+.5*cos(8.*a-2.1*clock+.7*sin(16.*a)),4.);
      sheen+=vec3(.53,1.36,2.11)*storm.w;
      col+=vec3(.18,.3,1.)*(storm.y*.17+storm.w*.82)*(rim+.42*ribbon);
      sheen+=vec3(.9,.49,.075)*(seaLife.x*.6+seaLife.y);
      col+=seaLife.z*(.25+chase)*vec3(.66,.07,.93)*(ribbon+fres*.76);
      col+=vec3(.8,.16,.06)*seaLife.y*(.48*rim+.41*ribbon);
      col*=mix(.90,1.,rim);
      col+=sheen*(.68*fres+1.36*ribbon)*mix(1.,.2,lining);
      col+=vec3(.21,.64,.93)*gauss((nv-.25-.03*sin(a*16.))*22.)*(.2+.8*sky);
      vec2 uv=gl_FragCoord.xy/pixels;
      vec2 shift=bendRay(V,n,nv)*mag*(.7+.64*thick)*mix(36.,-11.,lining)/pixels;
      vec2 q=uv+shift;
      if(any(lessThan(q,vec2(0.)))||any(greaterThan(q,vec2(1.)))||
         texture2D(zScene,q).r<=gl_FragCoord.z)q=uv;
      vec4 inside=texture2D(below,q);
      if(diffuseBell && lining<.5){
        // Scatter only the light of the organs. Keep the silhouette sharp.
        vec2 h=(.85+1.6*thick)*mag/pixels;
        vec3 soft=texture2D(below,q+vec2(h.x,0.)).rgb+texture2D(below,q-vec2(h.x,0.)).rgb
                 +texture2D(below,q+vec2(0.,h.y)).rgb+texture2D(below,q-vec2(0.,h.y)).rgb;
        inside.rgb+=soft*vec3(.033,.014,.021)*thick;
      }
      vec3 transmission=exp(-vec3(.32,.17,.057)*thick*mix(.82,.37,lining));
      float coverage=k*alpha;
      emit(col*k+inside.rgb*transmission*(1.-coverage),coverage+inside.a*(1.-coverage));
    }`;
  const front=[];
  for(const [order,face,lining] of [[0,-1,0],[1,-1,1],[6,1,1],[7,1,0]]){
    const layer=batch(dome,order,shellVS,shellFS,{face:slot(face),lining:slot(lining),below:slot(null)});
    if(face>0)front.push(layer);
  }
  // Separate low-res field so the background remains on its native pixel grid.
  const lensMesh=batch(dome,8,shellVS,lensMath+`
    void main(){
      vec3 V=normalize(cameraPosition-P),n=normalize(N);
      float nv=dot(n,V);
      if(nv<=0.)discard;
      float path=thickness(st.y,st.x*TAU,nv);
      vec2 slope=bendRay(V,n,nv)*(.7+.64*path);
      gl_FragColor=vec4(clamp(.5+slope,0.,1.),.5*path,1.);
    }`,{lining:slot(0)});
  lensMesh.layers.set(3);
  lensMesh.material.blending=T.NoBlending;
  const copy=pmat(`
    varying vec2 v;
    uniform sampler2D src;
    void main(){gl_FragColor=texture2D(src,v);}`,{src:slot(null)});

  // Four folded horseshoe organs and a central stomach, all under the membrane.
  const tissue=new T.SphereGeometry(1,36,20);
  batch(tissue,4,`
    varying vec3 n;
    varying vec2 st;
    void main(){
      n=normalMatrix*normal;
      st=uv;
      vec3 p=position*vec3(13.,8.,13.)*(1.+.13*beat);
      p.y+=12.+stroke*2.;
      p.xz*=1.+.17*cos(uv.x*4.*TAU);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,`
    varying vec3 n;
    varying vec2 st;
    void main(){
      float k=abs(normalize(n).z);
      float filament=pow(.5+.5*cos(st.x*24.*TAU+sin(st.y*18.)),4.);
      vec3 c=mix(vec3(.34,.02,.19),vec3(1.64,.91,.51),pow(k,2.));
      c+=vec3(.74,.42,.16)*filament;
      c=mix(c,vec3(.41,.96,1.49)*(.28+1.7*k*k+filament),seaLife.z);
      emit(c*(.47+.14*beat+wave(.06)),.29);
    }`);
  const lobes=new T.PlaneGeometry(1,1,48,12);
  // Use one instanced batch per organ family.
  function copies(geo,count){
    const g=new T.InstancedBufferGeometry();
    g.index=geo.index;
    g.setAttribute('position',geo.attributes.position);
    g.setAttribute('uv',geo.attributes.uv);
    g.setAttribute('id',new T.InstancedBufferAttribute(Float32Array.from({length:count},(_,i)=>i),1));
    g.instanceCount=count;
    return g;
  }
  batch(copies(lobes,4),5,`
    attribute float id;
    varying vec2 st;
    void main(){
      float a=id*TAU*.25+.15*sin(clock*.59);
      float b=(uv.x-.5)*5.37;
      float r=15.+cos(b)*7.,side=sin(b)*12.;
      float tube=(3.3+1.2*sin(13.*b))*(.5+.6*sin(uv.x*3.14159));
      float d=tube*cos(TAU*uv.y);
      r+=d*cos(b);
      side+=d*sin(b);
      vec3 p=vec3(cos(a)*r-sin(a)*side,16.+4.*cos(b)+side*.51+sin(TAU*uv.y)*tube,sin(a)*r+cos(a)*side);
      p.xz*=1.-.11*beat;
      p.y+=stroke*3.;
      st=uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,`
    varying vec2 st;
    void main(){
      float edge=abs(cos(st.y*TAU));
      vec3 c=mix(vec3(.32,.027,.28),vec3(1.28,.49,.42),edge);
      emit(c*(.26+.11*stroke+wave(.12)*.51)*(.81+.27*cos(st.x*92.)),.18);
    }`);

  // Hanging filigree connecting the radial canals to the inner organs.
  batch(copies(new T.PlaneGeometry(1,1,1,32),32),3,`
    attribute float id;
    varying float f;
    void main(){
      f=uv.y;
      float a=id*TAU/32.;
      vec3 p=cap(a,.84,1.);
      vec3 organ=vec3(14.*cos(a),14.+stroke*3.,14.*sin(a));
      p=mix(p,organ,f);
      p.y+=sin(f*3.14159)*(9.+4.*cos(4.*a)+2.*sin(12.*f+clock));
      p.x+=position.x*1.14;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,`
    varying float f;
    void main(){
      vec3 warm=mix(vec3(.17,.5,.7),vec3(.97,.24,.25),f);
      emit(warm*(.29+wave(.16+.5*(1.-f))),.04);
    }`);

  // The resting shape is shared by the GPU spring pass and the drawing pass.
  // The first eight strips are wide, helically folded oral arms.
  const paths=`
    float randomId(float i){return fract((i*17.743+.73)*(.81+i*.033));}
    vec3 rest(float i,float f){
      float seed=randomId(i);
      float a=i<8.?i*TAU/8.:(i-8.)*TAU/48.;
      float ph=clock*(.89+seed*.44)+randomId(i+71.)*TAU;
      vec3 p;
      if(i<8.){
        float twist=a+f*3.7+.5*sin(f*9.-clock*1.3);
        float radius=(11.+10.*seed)*(1.-.39*f)+3.*sin(ph-8.*f);
        p=vec3(radius*cos(twist),14.-f*(96.+40.*seed),radius*sin(twist));
        p.x+=8.*sin(13.*f-ph)*f;
      }else{
        p=cap(a,1.,0.);
        if(optics){
          // Travel time increases with tentacle length. At f=0 the rim stays pinned.
          float lag=f*(.61+.63*seed);
          float t=(clock-lag)*2.55;
          float phase=t-.6+.24*sin(t);
          float echo=arrival-lag-.31;
          float late=min(1.,pow(.5+.5*cos(phase),1.65)+.22*exp(-18.*echo*echo));
          p.xz*=(60.-12.*late)/(60.-12.*stroke);
          p.y+=4.*(late-stroke);
        }
        p.y-=f*(91.+95.*seed);
        p.xz*=1.-(.33+.32*randomId(i+91.))*sin(f*2.62);
        p.xz+=vec2(sin(ph-8.*f),cos(ph*.82-7.*f))*f*13.;
        p.x+=(3.+f*2.)*sin(f*19.+ph)*smoothstep(0.,.22,f);
        p.x+=2.1*sin(f*33.-ph*2.)*sin(f*7.);
        p.z+=f*7.*cos(ph+f*12.);
      }
      p.x+=f*(18.*sin(clock*.91-5.*f)+10.*sin(f*11.-clock*1.17))+f*f*27.;
      p.y+=smoothstep(0.,.38,f)*(6.*sin(beat*1.6-5.*f)+5.*sin(ph-5.*f));
      return p;
    }
  `;
  const count=56,segments=76;
  const size=`const vec2 grid=vec2(${count}.,${segments+1}.);`;
  const state={...U,previous:slot(null),field:slot(null),dt:slot(0),rootMatrix:slot(root.matrixWorld)};
  const solve=pmat(shared+paths+size+`
    ${DiveSim.fieldUV}
    uniform sampler2D previous,field;
    uniform mat4 rootMatrix;
    uniform float dt;
    void main(){
      vec2 uv=gl_FragCoord.xy/grid;
      vec2 ij=floor(gl_FragCoord.xy);
      float f=ij.y/(grid.y-1.);
      if(ij.y<.5){gl_FragColor=vec4(0.);return;}
      vec4 old=texture2D(previous,uv);
      vec2 world=(rootMatrix*vec4(rest(ij.x,f),1.)).xy+old.xy;
      vec2 vel=texture2D(field,swimUV(world)).xy;
      vec2 adj=vec2(0.,1./grid.y);
      vec2 bend=texture2D(previous,uv-adj).xy+texture2D(previous,uv+adj).xy-2.*old.xy;
      vec2 target=vel/(1.+length(vel)*.014)*.58*smoothstep(0.,.36,f);
      vec2 speed=(old.zw+dt*(29.*(target-old.xy)+57.*bend))*exp(-7.7*dt);
      gl_FragColor=vec4(clamp(old.xy+speed*dt,vec2(-37.),vec2(37.)),speed);
    }`,state);
  batch(copies(new T.PlaneGeometry(1,1,1,segments),count),2,paths+size+`
    attribute float id;
    varying vec3 strand;
    uniform bool follow;
    uniform sampler2D history;
    void main(){
      float f=uv.y;
      vec3 p=rest(id,f);
      float ph=f*46.+id*2.-clock*2.;
      float w=(.59+.63*randomId(id+31.))*(1.-.44*f);
      if(id<8.){
        w=(7.8+3.2*sin(ph)+2.5*cos(ph*1.72))*(1.-.78*f);
        p.x+=3.4*sin(ph*.56)+position.x*sin(ph*1.4)*3.;
        p.y+=position.x*2.2*sin(ph);
        p.z+=cos(ph)*position.x*3.;
      }
      vec4 world=modelMatrix*vec4(p,1.);
      vec2 lookup=(vec2(id,f*(grid.y-1.))+.5)/grid;
      if(follow)world.xy+=texture2D(history,lookup).xy;
      world.x+=position.x*w;
      strand=vec3(id,uv.x,f);
      gl_Position=projectionMatrix*viewMatrix*world;
    }`,`
    varying vec3 strand;
    void main(){
      float id=strand.x,f=strand.z;
      float chase=pow(.5+.5*cos(f*18.-clock*3.+.61*id),7.);
      float bright=wave(.82+f*1.34)+seaLife.z*(.16+.78*chase);
      float fade=(1.-smoothstep(.52,1.,f))*(1.-.36*f);
      float hot=step(.86,fract(id*.618));
      vec3 tint=mix(vec3(.059,.64,.95),vec3(.94,.31,.32),hot);
      tint=mix(tint,vec3(.99,.46,.11),seaLife.y*(.35+.65*hot));
      tint=mix(tint,vec3(.79,.36,1.34),seaLife.z*(.33+.53*hot));
      if(id<8.){
        float hem=pow(abs(strand.y*2.-1.),3.);
        float phase=46.*f+2.*id-clock*2.;
        float fold=.5+.5*cos(phase+.7*sin(phase*2.)+strand.y*4.);
        tint=mix(vec3(.34,.12,.64),vec3(.13,.79,.99),.5+.5*sin(phase*.37));
        if(mod(id,3.)<.5)tint=vec3(.97,.32,.32);
        emit(tint*(.21+.64*hem+.57*fold+bright)*fade,.33*fade);
      }else{
        float knot=pow(.5+.5*cos(f*93.+id*4.),26.);
        float k=.24+.37*fract(id*.38)+.68*knot+bright;
        k*=.85+.23*sin(27.*f+clock*.94+id*4.);
        emit(tint*k*fade,.105*fade);
      }
    }`);

  function pose(t,origin,age){
    const phase=t*2.55-.6+.24*Math.sin(t*2.55);
    const beat=Math.cos(phase);
    const x=415+9*Math.sin(t*.42+.47);
    const y=-831+5*Math.sin(t*.74)+2.7*Math.sin(t*2.55);
    const arrival=age-Math.hypot(origin.x-x,origin.y-y-15)/125;
    const stroke=Math.min(1,Math.pow(.5+.5*beat,1.65)+.22*Math.exp(-((arrival-.31)**2)*18));
    const jet=stroke*Math.max(0,-Math.sin(phase))*1.65;
    const light=(1.+.28*seaLife.value.z)*.54+.53*stroke+.58*Math.exp(-((arrival-.52)**2)*7);
    return {t,beat,x,y,z:-66,arrival,stroke,jet,light};
  }
  let target,scratch,lensTarget,read,write,last=-1;
  function render(renderer,camera,stage,g,velocity,diffuse,power,spot,scale,optics,zoom){
    if(!g||camera.position.y>-565||Math.abs(g.x-camera.position.x)>stage.width*.7+164){
      return null;
    }
    const w=stage.width*scale,h=stage.height*scale;
    if(!target)target=mkRT(w,h,0);
    if(target.width!==w||target.height!==h)target.setSize(w,h);
    root.position.set(g.x,g.y,g.z);
    root.rotation.set(-.034+.11*Math.sin(g.t*.74),g.t*.13,-.17+.10*Math.sin(g.t*.7),'ZXY');
    root.updateMatrixWorld(true);
    U.clock.value=g.t;U.beat.value=g.beat;U.stroke.value=g.stroke;
    U.arrival.value=g.arrival;U.cascade.value=g.tide;U.hush.value=g.hush;U.diffuseBell.value=diffuse;
    U.zScene.value=stage.depthTexture;U.pixels.value.set(w,h);
    U.lamp.value.copy(spot.position);
    U.beam.value.subVectors(spot.target.position,spot.position).normalize();
    U.power.value=power;
    U.mag.value=scale*zoom;
    U.optics.value=optics;
    if(velocity && g.t!==last){
      if(!read){
        read=mkRT(count,segments+1,0);write=mkRT(count,segments+1,0);
      }
      if(last<0||g.t-last>.3){
        renderer.setRenderTarget(read);
        renderer.setClearColor(0,0);
        renderer.clear();
      }
      state.previous.value=read.texture;
      state.field.value=velocity;
      state.dt.value=Math.min(.05,g.t-last);
      pass(solve,write);
      [read,write]=[write,read];
      last=g.t;
    }
    U.follow.value=!!velocity;
    U.history.value=read?.texture||null;
    const mask=camera.layers.mask;
    camera.layers.set(0);
    front.forEach((mesh,i)=>{
      mesh.layers.set(optics?i+1:0);
      mesh.material.blending=optics?T.NoBlending:T.CustomBlending;
    });
    renderer.setRenderTarget(target);
    renderer.setClearColor(0,0);
    renderer.clear();
    renderer.render(scene,camera);
    if(optics){
      if(!scratch)scratch=mkRT(w,h,0);
      if(!lensTarget)lensTarget=mkRT(stage.width,stage.height,0);
      scratch.setSize(w,h);
      lensTarget.setSize(stage.width,stage.height);
      // Read the previous layer only. Each interface replaces just its own pixels.
      front.forEach((mesh,i)=>{
        copy.uniforms.src.value=target.texture;
        pass(copy,scratch);
        mesh.material.uniforms.below.value=target.texture;
        camera.layers.set(i+1);
        renderer.render(scene,camera);
        mesh.material.uniforms.below.value=null;
        [target,scratch]=[scratch,target];
      });
      camera.layers.set(3);
      renderer.setRenderTarget(lensTarget);
      renderer.clear();
      renderer.render(scene,camera);
    }
    camera.layers.mask=mask;
    renderer.setClearColor(0,1);
    return target.texture;
  }
  return {pose,render,get lens(){return lensTarget?.texture||null;}};
}
